import type { NextFunction, Request, Response } from "express";
import { logger } from "../utils/logger";
import { ErrorCode, sendError } from "../utils/response";

export function notFoundHandler(req: Request, res: Response) {
  sendError(res, "Not found", ErrorCode.NOT_FOUND);
}

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  const message = err instanceof Error ? err.message : "Internal server error";
  logger.error("Unhandled request error", { message, path: req.path });
  sendError(res, "Internal server error", ErrorCode.INTERNAL_SERVER_ERROR);
}
