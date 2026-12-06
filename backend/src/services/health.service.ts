import { pool } from "../db";
import { redis } from "../redis/client";
import { HEALTH_CHECK_TIMEOUT_MS } from "../config/constants";

export type HealthStatus = {
  status: "ok" | "degraded";
  checks: { database: boolean; redis: boolean };
};

async function isUp({ check }: { check: () => Promise<unknown> }): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error("Health check timed out")), HEALTH_CHECK_TIMEOUT_MS);
  });

  try {
    await Promise.race([check(), deadline]);
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export async function getHealthStatus(): Promise<HealthStatus> {
  const [database, cache] = await Promise.all([
    isUp({ check: () => pool.query("SELECT 1") }),
    isUp({ check: () => redis.ping() }),
  ]);
  const checks = { database, redis: cache };

  const healthy = checks.database && checks.redis;
  return { status: healthy ? "ok" : "degraded", checks };
}
