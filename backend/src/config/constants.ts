import "dotenv/config";
import { z } from "zod";

// A blank line in .env counts as unset.
const optional = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((value) => value || undefined, schema.optional());

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  REDIS_URL: z.string().min(1, "REDIS_URL is required"),
  APP_URL: z.string().url().default("http://localhost:5173"),
  SHORT_URL_BASE: z.string().url().default("http://localhost:3000"),
  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),
  EMAIL_SERVICE_URL: optional(z.string().url()),
  EMAIL_SERVICE_SECRET: optional(z.string().min(32, "EMAIL_SERVICE_SECRET must be at least 32 characters")),
  VISITOR_HASH_SECRET: optional(z.string().min(32, "VISITOR_HASH_SECRET must be at least 32 characters")),
  RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().default(60),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;


// Server
// Must stay below the 5s that tsx watch waits before force-killing.
export const SHUTDOWN_TIMEOUT_MS = 3000;
export const HEALTH_CHECK_TIMEOUT_MS = 2000;

// Auth
export const REFRESH_COOKIE_NAME = "refresh_token";
export const ACCESS_TTL_SECONDS = 15 * 60;
export const REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60;
export const MAGIC_LINK_TTL_SECONDS = 15 * 60;

// Email
export const EMAIL_SEND_TIMEOUT_MS = 10_000; // 10 seconds

// Links
export const CODE_LENGTH = 7;
export const CODE_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
export const MAX_CODE_ATTEMPTS = 5;
export const MAX_LISTED_LINKS = 100;
export const LINK_CACHE_TTL_SECONDS = 24 * 60 * 60;
export const LINK_MISSING_TTL_SECONDS = 60;
export const LINK_MISSING_MARKER = "";
export const ANALYTICS_DAYS = 30;
export const ANALYTICS_TOP_ITEMS = 5;
export const DAY_MS = 24 * 60 * 60 * 1000;

// Queues
export const CLICK_EVENTS_QUEUE = "click-events";

// Database
export const FOREIGN_KEY_VIOLATION = "23503"; // Postgres error code
