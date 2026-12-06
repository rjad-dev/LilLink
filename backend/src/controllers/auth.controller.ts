import type { CookieOptions, Request, Response } from "express";
import { env, REFRESH_COOKIE_NAME, REFRESH_TTL_SECONDS } from "../config/constants";
import { findUserById, redeemMagicLink, sendMagicLink } from "../services/auth.service";
import {
  blacklistAccessToken,
  consumeRefreshToken,
  issueTokens,
} from "../services/token.service";
import { readBearerToken } from "../utils/bearer";
import { validated } from "../middleware/validate";
import { BackendError, ErrorCode } from "../utils/response";
import { magicLinkSchema, verifySchema } from "../validators/auth.validator";

const cookieOptions: CookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: env.NODE_ENV === "production",
  path: "/api/v1/auth",
};

function readRefreshCookie({ req }: { req: Request }) {
  const prefix = `${REFRESH_COOKIE_NAME}=`;
  const cookie = req.headers.cookie?.split(";").map((c) => c.trim()).find((c) => c.startsWith(prefix));
  return cookie?.slice(prefix.length);
}

async function startSession({ res, user }: { res: Response; user: { id: string; email: string } }) {
  const { accessToken, refreshToken } = await issueTokens({ userId: user.id });
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, { ...cookieOptions, maxAge: REFRESH_TTL_SECONDS * 1000 });
  res.success({ message: "Logged in", data: { accessToken, user: { id: user.id, email: user.email } } });
}

export async function requestMagicLink(_req: Request, res: Response) {
  const { body } = validated<typeof magicLinkSchema>({ res });

  await sendMagicLink({ email: body.email });
  res.success({ message: "Check your email for a login link", data: null });
}

export async function verifyMagicLink(_req: Request, res: Response) {
  const { body } = validated<typeof verifySchema>({ res });

  const user = await redeemMagicLink({ token: body.token });
  if (!user) throw new BackendError({ code: ErrorCode.UNAUTHORIZED, message: "Invalid or expired link" });
  await startSession({ res, user });
}

export async function refresh(req: Request, res: Response) {
  const token = readRefreshCookie({ req });
  const userId = token ? await consumeRefreshToken({ token }) : null;
  const user = userId ? await findUserById({ id: userId }) : null;
  if (!user) throw new BackendError({ code: ErrorCode.UNAUTHORIZED, message: "Please log in again" });
  await startSession({ res, user });
}

export async function logout(req: Request, res: Response) {
  const token = readRefreshCookie({ req });
  if (token) await consumeRefreshToken({ token });

  // Not behind requireAuth: logout must still work once the access token has expired.
  const accessToken = readBearerToken({ req });
  if (accessToken) await blacklistAccessToken({ token: accessToken });

  res.clearCookie(REFRESH_COOKIE_NAME, cookieOptions);
  res.success({ message: "Logged out", data: null });
}

export async function me(_req: Request, res: Response) {
  const user = await findUserById({ id: res.locals.userId });
  if (!user) throw new BackendError({ code: ErrorCode.UNAUTHORIZED, message: "Authentication required" });
  res.success({ message: "User fetched", data: { user: { id: user.id, email: user.email } } });
}
