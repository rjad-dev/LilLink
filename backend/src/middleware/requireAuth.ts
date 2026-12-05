import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../services/token.service";
import { readBearerToken } from "../utils/bearer";
import { BackendError, ErrorCode } from "../utils/response";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const token = readBearerToken({ req });
  const userId = token ? await verifyAccessToken({ token }) : null;

  if (!userId) throw new BackendError({ code: ErrorCode.UNAUTHORIZED, message: "Authentication required" });

  res.locals.userId = userId;
  next();
}
