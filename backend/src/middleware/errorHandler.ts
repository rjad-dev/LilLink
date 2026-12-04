import type { NextFunction, Request, Response } from "express";
import { logger } from "../utils/logger";

export function notFoundHandler(req: Request, res: Response) {
  res.status(404).json({ error: "Not found" });
}

export function errorHandler(err: unknown, req: Request, res: Response, next: NextFunction) {
  const message = err instanceof Error ? err.message : "Internal server error";
  logger.error("Unhandled request error", { message, path: req.path });
  res.status(500).json({ error: "Internal server error" });
}
