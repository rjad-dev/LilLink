import type { Request, Response } from "express";
import { getHealthStatus } from "../services/health.service";

export async function getHealth(_req: Request, res: Response) {
  const health = await getHealthStatus();
  const healthy = health.status === "ok";
  res.success({
    message: healthy ? "Service is healthy" : "Service is degraded",
    data: health,
    statusCode: healthy ? 200 : 503,
  });
}
