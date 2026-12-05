import type { NextFunction, Request, Response } from "express";
import { verifyAccessToken } from "../services/token.service";
import { readBearerToken } from "../utils/bearer";
import { ErrorCode, sendError } from "../utils/response";

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const token = readBearerToken(req);
    const userId = token ? await verifyAccessToken(token) : null;

    if (!userId) {
      sendError(res, "Authentication required", ErrorCode.UNAUTHORIZED);
      return;
    }

    res.locals.userId = userId;
    next();
  } catch (err) {
    next(err);
  }
}
