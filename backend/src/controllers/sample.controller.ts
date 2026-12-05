import type { Request, Response } from "express";
import { getSampleMessage } from "../services/sample.service";

export function getSample(_req: Request, res: Response) {
  res.success({ message: "Sample fetched", data: getSampleMessage() });
}
