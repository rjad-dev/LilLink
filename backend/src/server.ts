import express from "express";
import { router } from "./routes";
import { rateLimiter } from "./middleware/rateLimiter";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

export function createServer() {
  const app = express();

  app.use(express.json());
  app.use(rateLimiter());

  app.use("/api/v1", router);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
