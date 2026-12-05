import type { Request } from "express";

export function readBearerToken({ req }: { req: Request }) {
  const [scheme, token] = req.headers.authorization?.split(" ") ?? [];
  return scheme === "Bearer" ? token : undefined;
}
