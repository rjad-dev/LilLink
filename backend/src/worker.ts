import { env } from "./config/env";
import { defaultWorker } from "./queue/worker";
import { logger } from "./utils/logger";

logger.info("Worker process started", { env: env.NODE_ENV });

process.on("SIGTERM", async () => {
  await defaultWorker.close();
  process.exit(0);
});
