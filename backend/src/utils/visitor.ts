import { createHmac, randomBytes } from "node:crypto";
import type { Request } from "express";
import { env } from "../config/constants";

const secret = env.VISITOR_HASH_SECRET ?? randomBytes(32).toString("hex");
export function getVisitorHash({ req }: { req: Request }) {
  const day = new Date().toISOString().slice(0, 10);
  const visitor = `${req.ip ?? ""}|${req.headers["user-agent"] ?? ""}|${day}`;
  return createHmac("sha256", secret).update(visitor).digest("hex").slice(0, 32);
}
export function getCountry({ req }: { req: Request }) {
  const country = req.headers["cf-ipcountry"];
  return typeof country === "string" && country !== "XX" && country !== "T1" ? country : null;
}
