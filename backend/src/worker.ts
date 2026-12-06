import { env } from "./config/constants";
import { clickEventsWorker } from "./queue/worker";
import { logger } from "./utils/logger";

logger.info({ message: "Worker process started", meta: { env: env.NODE_ENV } });

process.on("SIGTERM", async () => {
  await clickEventsWorker.close();
  process.exit(0);
});
