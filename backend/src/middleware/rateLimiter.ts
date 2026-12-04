import type { NextFunction, Request, Response } from "express";
import { env } from "../config/env";
import { redis } from "../redis/client";
import { ErrorCode, sendError } from "../utils/response";

type RateLimiterOptions = {
  windowSeconds?: number;
  maxRequests?: number;
  keyPrefix?: string;
};

export function rateLimiter(options: RateLimiterOptions = {}) {
  const windowSeconds = options.windowSeconds ?? env.RATE_LIMIT_WINDOW_SECONDS;
  const maxRequests = options.maxRequests ?? env.RATE_LIMIT_MAX_REQUESTS;
  const keyPrefix = options.keyPrefix ?? "ratelimit";

  return async function rateLimiterMiddleware(req: Request, res: Response, next: NextFunction) {
    const identifier = req.ip ?? "unknown";
    const key = `${keyPrefix}:${identifier}`;

    try {
      const current = await redis.incr(key);

      if (current === 1) {
        await redis.expire(key, windowSeconds);
      }

      if (current > maxRequests) {
        const ttl = await redis.ttl(key);
        res.setHeader("Retry-After", ttl > 0 ? ttl : windowSeconds);
        sendError(res, "Too many requests", ErrorCode.TOO_MANY_REQUESTS);
        return;
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
