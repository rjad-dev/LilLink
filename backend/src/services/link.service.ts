import { randomInt, randomUUID } from "node:crypto";
import type { Request } from "express";
import { and, count, countDistinct, desc, eq, gte, sql, type SQL } from "drizzle-orm";
import {
  ANALYTICS_DAYS,
  ANALYTICS_TOP_ITEMS,
  CODE_ALPHABET,
  CODE_LENGTH,
  DAY_MS,
  env,
  LINK_CACHE_TTL_SECONDS,
  LINK_MISSING_MARKER,
  LINK_MISSING_TTL_SECONDS,
  MAX_CODE_ATTEMPTS,
  MAX_LISTED_LINKS,
} from "../config/constants";
import { db } from "../db";
import { clickEvents, links } from "../db/schema";
import { enqueueClickEvent } from "../queue/clickEvents";
import { redis } from "../redis/client";
import { logger } from "../utils/logger";
import { BackendError, ErrorCode } from "../utils/response";
import { extractClickMetadata } from "../utils/ua-parser";
import { getCountry, getVisitorHash } from "../utils/visitor";

const cacheKey = ({ code }: { code: string }) => `link:${code}`;

const BLOCKED_HOSTS = new Set([new URL(env.APP_URL).host, new URL(env.SHORT_URL_BASE).host]);

const toLink = (link: typeof links.$inferSelect) => ({
  id: link.id,
  code: link.code,
  targetUrl: link.targetUrl,
  shortUrl: new URL(link.code, env.SHORT_URL_BASE).toString(),
  createdAt: link.createdAt,
});

function generateCode() {
  return Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
}

// Returns the normalized URL, or throws a 400 for anything we do not want to shorten.
function parseTarget({ url }: { url: string }) {
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    throw new BackendError({ code: ErrorCode.BAD_REQUEST, message: "A valid URL is required" });
  }
  if (target.protocol !== "http:" && target.protocol !== "https:") {
    throw new BackendError({ code: ErrorCode.BAD_REQUEST, message: "Only http and https URLs can be shortened" });
  }
  if (BLOCKED_HOSTS.has(target.host)) {
    throw new BackendError({ code: ErrorCode.BAD_REQUEST, message: "This URL cannot be shortened" });
  }
  return target.toString();
}

export async function createLink({ userId, url }: { userId: string; url: string }) {
  const targetUrl = parseTarget({ url });

  for (let attempt = 0; attempt < MAX_CODE_ATTEMPTS; attempt++) {
    const code = generateCode();
    const [link] = await db
      .insert(links)
      .values({ code, targetUrl, userId })
      .onConflictDoNothing({ target: links.code })
      .returning();
    if (!link) continue;

    await redis.del(cacheKey({ code }));
    return toLink(link);
  }

  throw new Error("Could not generate a unique link code");
}

export async function listLinks({ userId }: { userId: string }) {
  const rows = await db
    .select()
    .from(links)
    .where(eq(links.userId, userId))
    .orderBy(desc(links.createdAt))
    .limit(MAX_LISTED_LINKS);
  return rows.map(toLink);
}

export async function deleteLink({ userId, id }: { userId: string; id: string }) {
  const [link] = await db
    .delete(links)
    .where(and(eq(links.id, id), eq(links.userId, userId)))
    .returning({ code: links.code });
  if (!link) throw new BackendError({ code: ErrorCode.NOT_FOUND, message: "Link not found" });

  await redis.del(cacheKey({ code: link.code }));
}

type ResolvedLink = { id: string; targetUrl: string };

export async function resolveCode({ code }: { code: string }): Promise<ResolvedLink | null> {
  const cached = await redis.get(cacheKey({ code }));
  if (cached === LINK_MISSING_MARKER) return null;
  if (cached !== null) {
    try {
      return JSON.parse(cached) as ResolvedLink;
    } catch {
    }
  }

  const [link] = await db
    .select({ id: links.id, targetUrl: links.targetUrl })
    .from(links)
    .where(eq(links.code, code));
  if (!link) {
    await redis.set(cacheKey({ code }), LINK_MISSING_MARKER, "EX", LINK_MISSING_TTL_SECONDS);
    return null;
  }

  await redis.set(cacheKey({ code }), JSON.stringify(link), "EX", LINK_CACHE_TTL_SECONDS);
  return link;
}

export async function redirectLink({ code, req }: { code: string; req: Request }) {
  const link = await resolveCode({ code });
  if (!link) return null;

  const metadata = extractClickMetadata({ req });
  const event = {
    eventId: randomUUID(),
    urlId: link.id,
    visitorHash: getVisitorHash({ req }),
    referrer: metadata.referrer,
    country: getCountry({ req }),
    deviceType: metadata.deviceType,
    browser: metadata.browser,
    operatingSystem: metadata.operatingSystem,
    clickedAt: new Date().toISOString(),
  };

  // The visitor must never wait for, or be blocked by, click tracking.
  enqueueClickEvent({ event }).catch((err: Error) =>
    logger.error({ message: "Could not queue click", meta: { eventId: event.eventId, error: err.message } }),
  );

  return link.targetUrl;
}

export async function getLinkAnalytics({ userId, id }: { userId: string; id: string }) {
  const [link] = await db
    .select({ id: links.id })
    .from(links)
    .where(and(eq(links.id, id), eq(links.userId, userId)));
  if (!link) throw new BackendError({ code: ErrorCode.NOT_FOUND, message: "Link not found" });

  const since = new Date(Date.now() - ANALYTICS_DAYS * DAY_MS);
  const inWindow = and(eq(clickEvents.urlId, id), gte(clickEvents.clickedAt, since));

  const topBy = async (expression: SQL<string>) => {
    const label = expression.as("label");
    const clicks = count().as("clicks");
    return db
      .select({ label, clicks })
      .from(clickEvents)
      .where(inWindow)
      .groupBy(label)
      .orderBy(desc(clicks))
      .limit(ANALYTICS_TOP_ITEMS);
  };

  const day = sql<string>`to_char(${clickEvents.clickedAt} at time zone 'UTC', 'YYYY-MM-DD')`.as("day");
  const [[totals], perDay, countries, browsers, operatingSystems, devices, referrers] = await Promise.all([
    db
      .select({ clicks: count(), visitors: countDistinct(clickEvents.visitorHash) })
      .from(clickEvents)
      .where(inWindow),
    db.select({ day, clicks: count() }).from(clickEvents).where(inWindow).groupBy(day),
    topBy(sql<string>`coalesce(${clickEvents.country}, 'Unknown')`),
    topBy(sql<string>`${clickEvents.browser}`),
    topBy(sql<string>`${clickEvents.operatingSystem}`),
    topBy(sql<string>`${clickEvents.deviceType}`),
    topBy(sql<string>`coalesce(substring(${clickEvents.referrer} from '^https?://([^/?#]+)'), 'Direct')`),
  ]);

  const clicksByDay = new Map(perDay.map((row) => [row.day, row.clicks]));
  const daily = Array.from({ length: ANALYTICS_DAYS }, (_, index) => {
    const date = new Date(Date.now() - (ANALYTICS_DAYS - 1 - index) * DAY_MS).toISOString().slice(0, 10);
    return { date, clicks: clicksByDay.get(date) ?? 0 };
  });

  return {
    days: ANALYTICS_DAYS,
    totals,
    daily,
    breakdowns: { countries, browsers, operatingSystems, devices, referrers },
  };
}
