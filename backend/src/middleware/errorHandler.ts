import type { NextFunction, Request, Response } from "express";
import { logger } from "../utils/logger";
import { BackendError, ErrorCode } from "../utils/response";

export function notFoundHandler() {
  throw new BackendError({ code: ErrorCode.NOT_FOUND, message: "Not found" });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  let error = err;

  // express.json() rejects a malformed body before it reaches validation.
  if (err instanceof SyntaxError && "type" in err && err.type === "entity.parse.failed") {
    error = new BackendError({ code: ErrorCode.BAD_REQUEST, message: "Request body is not valid JSON" });
  }

  // Anything that is not an BackendError is unexpected: log it and keep its details private.
  if (!(error instanceof BackendError)) {
    const message = err instanceof Error ? err.message : "Internal server error";
    logger.error({ message: "Unhandled request error", meta: { message, path: req.path } });
    error = new BackendError({ code: ErrorCode.INTERNAL_SERVER_ERROR, message: "Internal server error" });
  }

  const { status, code, message } = error as BackendError;
  res.status(status).json({ success: false, data: null, error: { code, message } });
}
