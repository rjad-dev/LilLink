import { Worker } from "bullmq";
import { queueConnection } from "./connection";
import { logger } from "../utils/logger";

// Placeholder queue name; rename/split into real queues as background jobs are implemented.
const QUEUE_NAME = "default";

export const defaultWorker = new Worker(
  QUEUE_NAME,
  async (job) => {
    logger.info({ message: "Processing job", meta: { jobId: job.id, name: job.name } });
  },
  queueConnection
);

defaultWorker.on("completed", (job) => {
  logger.info({ message: "Job completed", meta: { jobId: job.id } });
});

defaultWorker.on("failed", (job, err) => {
  logger.error({ message: "Job failed", meta: { jobId: job?.id, error: err.message } });
});
