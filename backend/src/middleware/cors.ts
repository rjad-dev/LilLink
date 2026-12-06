import type { NextFunction, Request, Response } from "express";
import { env } from "../config/constants";

const allowedOrigin = new URL(env.APP_URL).origin;

export function cors(req: Request, res: Response, next: NextFunction) {
  res.vary("Origin");

  if (req.headers.origin === allowedOrigin) {
    res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE");
  }

  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }

  next();
}
