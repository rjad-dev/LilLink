import Redis from "ioredis";
import { env } from "../config/constants";
import { logger } from "../utils/logger";

export const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: null,
});

redis.on("error", (err) => logger.error({ message: "Redis connection error", meta: { error: err.message } }));
