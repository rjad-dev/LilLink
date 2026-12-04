import type { Request, Response } from "express";
import { getSampleMessage } from "../services/sample.service";
import { sendSuccess } from "../utils/response";

export function getSample(_req: Request, res: Response) {
  sendSuccess(res, getSampleMessage());
}
