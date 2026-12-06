import express from "express";
import { router } from "./routes";
import { redirectRouter } from "./routes/link.routes";
import { cors } from "./middleware/cors";
import { rateLimiter } from "./middleware/rateLimiter";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler";

export function createServer() {
  const app = express();

  app.use(cors);
  app.use(express.json());
  app.use(rateLimiter());

  app.use("/api/v1", router);
  app.use(redirectRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
