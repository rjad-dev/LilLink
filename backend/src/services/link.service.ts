import { randomInt } from "node:crypto";
import { and, desc, eq } from "drizzle-orm";
import { env } from "../config/env";
import { db } from "../db";
import { links } from "../db/schema";
import { redis } from "../redis/client";
import { BackendError, ErrorCode } from "../utils/response";
import { CODE_LENGTH } from "../validators/link.validator";

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const MAX_CODE_ATTEMPTS = 5;
const MAX_LISTED_LINKS = 100;

const CACHE_TTL_SECONDS = 24 * 60 * 60;
// Unknown codes are cached briefly so guessing codes does not hit Postgres every time.
const MISSING_TTL_SECONDS = 60;
const MISSING = "";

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
  return Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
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
    if (!link) continue; // the code is taken, try another

    // Drop a cached "missing" answer for a code that now exists.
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

// Redis first, then Postgres. Returns null when the code does not exist.
export async function resolveCode({ code }: { code: string }) {
  const cached = await redis.get(cacheKey({ code }));
  if (cached !== null) return cached === MISSING ? null : cached;

  const [link] = await db.select({ targetUrl: links.targetUrl }).from(links).where(eq(links.code, code));
  if (!link) {
    await redis.set(cacheKey({ code }), MISSING, "EX", MISSING_TTL_SECONDS);
    return null;
  }

  await redis.set(cacheKey({ code }), link.targetUrl, "EX", CACHE_TTL_SECONDS);
  return link.targetUrl;
}
