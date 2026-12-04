import { pool } from "../db";
import { redis } from "../redis/client";

export type HealthStatus = {
  status: "ok" | "degraded";
  checks: { database: boolean; redis: boolean };
};

export async function getHealthStatus(): Promise<HealthStatus> {
  const checks = { database: false, redis: false };

  try {
    await pool.query("SELECT 1");
    checks.database = true;
  } catch {
    checks.database = false;
  }

  try {
    await redis.ping();
    checks.redis = true;
  } catch {
    checks.redis = false;
  }

  const healthy = checks.database && checks.redis;
  return { status: healthy ? "ok" : "degraded", checks };
}
