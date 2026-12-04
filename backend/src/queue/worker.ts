import { Worker } from "bullmq";
import { queueConnection } from "./connection";
import { logger } from "../utils/logger";

// Placeholder queue name; rename/split into real queues as background jobs are implemented.
const QUEUE_NAME = "default";

export const defaultWorker = new Worker(
  QUEUE_NAME,
  async (job) => {
    logger.info("Processing job", { jobId: job.id, name: job.name });
  },
  queueConnection
);

defaultWorker.on("completed", (job) => {
  logger.info("Job completed", { jobId: job.id });
});

defaultWorker.on("failed", (job, err) => {
  logger.error("Job failed", { jobId: job?.id, error: err.message });
});
