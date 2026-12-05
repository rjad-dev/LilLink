import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env";
import { redis } from "../redis/client";

export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;

// Only refresh tokens listed in Redis are accepted, so they can be revoked.
const refreshKey = ({ jti }: { jti: string }) => `refresh:${jti}`;
// Access tokens revoked at logout, kept only until they would have expired anyway.
const blacklistKey = ({ jti }: { jti: string }) => `blacklist:${jti}`;

function verify({ token, secret }: { token: string; secret: string }) {
  try {
    const payload = jwt.verify(token, secret, { algorithms: ["HS256"] });
    return typeof payload === "string" ? null : payload;
  } catch {
    return null;
  }
}

export async function issueTokens({ userId }: { userId: string }) {
  const jti = randomUUID();
  const accessToken = jwt.sign({}, env.JWT_ACCESS_SECRET, {
    subject: userId,
    jwtid: randomUUID(),
    expiresIn: ACCESS_TTL_SECONDS,
  });
  const refreshToken = jwt.sign({}, env.JWT_REFRESH_SECRET, {
    subject: userId,
    jwtid: jti,
    expiresIn: REFRESH_TTL_SECONDS,
  });

  await redis.set(refreshKey({ jti }), userId, "EX", REFRESH_TTL_SECONDS);
  return { accessToken, refreshToken };
}

export async function verifyAccessToken({ token }: { token: string }): Promise<string | null> {
  const payload = verify({ token, secret: env.JWT_ACCESS_SECRET });
  if (!payload?.sub || !payload.jti) return null;
  return (await redis.exists(blacklistKey({ jti: payload.jti }))) ? null : payload.sub;
}

export async function blacklistAccessToken({ token }: { token: string }) {
  const payload = verify({ token, secret: env.JWT_ACCESS_SECRET });
  if (!payload?.jti || !payload.exp) return; // invalid or already expired

  // EXAT expires the entry at the same moment as the token.
  await redis.set(blacklistKey({ jti: payload.jti }), "1", "EXAT", payload.exp);
}

// Consumes the refresh token: each one can be used once. Returns its user id.
export async function consumeRefreshToken({ token }: { token: string }): Promise<string | null> {
  const jti = verify({ token, secret: env.JWT_REFRESH_SECRET })?.jti;
  return jti ? redis.getdel(refreshKey({ jti })) : null;
}
