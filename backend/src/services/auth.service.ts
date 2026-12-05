import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { env } from "../config/env";
import { db } from "../db";
import { users } from "../db/schema";
import { redis } from "../redis/client";
import { logger } from "../utils/logger";
import { isEmailConfigured, sendMagicLinkEmail } from "./email.service";

const MAGIC_LINK_TTL_SECONDS = 15 * 60;

const magicKey = ({ token }: { token: string }) => `magic-link:${createHash("sha256").update(token).digest("hex")}`;

export async function sendMagicLink({ email }: { email: string }) {
  // A working login link must not reach production logs.
  if (!isEmailConfigured && env.NODE_ENV === "production") {
    throw new Error("Email delivery is not configured");
  }

  const token = randomBytes(32).toString("base64url");
  await redis.set(magicKey({ token }), email, "EX", MAGIC_LINK_TTL_SECONDS);

  const link = new URL("/auth/verify", env.APP_URL);
  link.searchParams.set("token", token);

  if (!isEmailConfigured) {
    logger.info({ message: "Magic link created", meta: { email, link: link.toString() } });
    return;
  }

  await sendMagicLinkEmail({
    to: email,
    link: link.toString(),
    expiresInMinutes: MAGIC_LINK_TTL_SECONDS / 60,
  });
}

// Single use. The first successful sign-in for an email creates the user.
export async function redeemMagicLink({ token }: { token: string }) {
  const email = await redis.getdel(magicKey({ token }));
  if (!email) return null;

  await db.insert(users).values({ email }).onConflictDoNothing({ target: users.email });
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return user ?? null;
}

export async function findUserById({ id }: { id: string }) {
  const [user] = await db.select().from(users).where(eq(users.id, id));
  return user ?? null;
}
