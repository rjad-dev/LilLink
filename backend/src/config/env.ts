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

  // Public address of this API; short links are built on it.
  SHORT_URL_BASE: z.string().url().default("http://localhost:3000"),

  JWT_ACCESS_SECRET: z.string().min(32, "JWT_ACCESS_SECRET must be at least 32 characters"),
  JWT_REFRESH_SECRET: z.string().min(32, "JWT_REFRESH_SECRET must be at least 32 characters"),

  // The email-service Worker. Without these, development logs magic links instead.
  EMAIL_SERVICE_URL: optional(z.string().url()),
  EMAIL_SERVICE_SECRET: optional(z.string().min(32, "EMAIL_SERVICE_SECRET must be at least 32 characters")),

  RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().default(60),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().default(100),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error("Invalid environment variables:", parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
