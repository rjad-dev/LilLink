import type { Request, Response } from "express";
import { getHealthStatus } from "../services/health.service";
import { sendSuccess } from "../utils/response";

export async function getHealth(_req: Request, res: Response) {
  const health = await getHealthStatus();
  sendSuccess(res, health, health.status === "ok" ? 200 : 503);
}
