import type { CookieOptions, NextFunction, Request, Response } from "express";
import { z } from "zod";
import { env } from "../config/env";
import { findUserById, redeemMagicLink, sendMagicLink } from "../services/auth.service";
import {
  blacklistAccessToken,
  consumeRefreshToken,
  issueTokens,
  REFRESH_TTL_SECONDS,
} from "../services/token.service";
import { readBearerToken } from "../utils/bearer";
import { ErrorCode, sendError, sendSuccess } from "../utils/response";

const emailBody = z.object({ email: z.string().trim().toLowerCase().email() });
const tokenBody = z.object({ token: z.string().min(1) });

const REFRESH_COOKIE = "refresh_token";
const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.NODE_ENV === "production",
  path: "/api/v1/auth",
};

function readRefreshCookie(req: Request) {
  const prefix = `${REFRESH_COOKIE}=`;
  const cookie = req.headers.cookie?.split(";").map((c) => c.trim()).find((c) => c.startsWith(prefix));
  return cookie?.slice(prefix.length);
}

async function startSession(res: Response, user: { id: string; email: string }) {
  const { accessToken, refreshToken } = await issueTokens(user.id);
  res.cookie(REFRESH_COOKIE, refreshToken, { ...cookieOptions, maxAge: REFRESH_TTL_SECONDS * 1000 });
  sendSuccess(res, { accessToken, user: { id: user.id, email: user.email } });
}

export async function requestMagicLink(req: Request, res: Response, next: NextFunction) {
  const body = emailBody.safeParse(req.body);
  if (!body.success) return sendError(res, "A valid email is required", ErrorCode.BAD_REQUEST);

  try {
    await sendMagicLink(body.data.email);
    sendSuccess(res, { message: "Check your email for a login link" });
  } catch (err) {
    next(err);
  }
}

export async function verifyMagicLink(req: Request, res: Response, next: NextFunction) {
  const body = tokenBody.safeParse(req.body);
  if (!body.success) return sendError(res, "Token is required", ErrorCode.BAD_REQUEST);

  try {
    const user = await redeemMagicLink(body.data.token);
    if (!user) return sendError(res, "Invalid or expired link", ErrorCode.UNAUTHORIZED);
    await startSession(res, user);
  } catch (err) {
    next(err);
  }
}

export async function refresh(req: Request, res: Response, next: NextFunction) {
  try {
    const token = readRefreshCookie(req);
    const userId = token ? await consumeRefreshToken(token) : null;
    const user = userId ? await findUserById(userId) : null;
    if (!user) return sendError(res, "Please log in again", ErrorCode.UNAUTHORIZED);
    await startSession(res, user);
  } catch (err) {
    next(err);
  }
}

export async function logout(req: Request, res: Response, next: NextFunction) {
  try {
    const token = readRefreshCookie(req);
    if (token) await consumeRefreshToken(token);

    // Not behind requireAuth: logout must still work once the access token has expired.
    const accessToken = readBearerToken(req);
    if (accessToken) await blacklistAccessToken(accessToken);

    res.clearCookie(REFRESH_COOKIE, cookieOptions);
    sendSuccess(res, null);
  } catch (err) {
    next(err);
  }
}

export async function me(_req: Request, res: Response, next: NextFunction) {
  try {
    const user = await findUserById(res.locals.userId);
    if (!user) return sendError(res, "Authentication required", ErrorCode.UNAUTHORIZED);
    sendSuccess(res, { user: { id: user.id, email: user.email } });
  } catch (err) {
    next(err);
  }
}
