import { Worker, type Job } from "bullmq";
import { db } from "../db";
import { clickEvents } from "../db/schema";
import { logger } from "../utils/logger";
import { type ClickEventJob } from "./clickEvents";
import { queueConnection } from "./connection";
import { CLICK_EVENTS_QUEUE, FOREIGN_KEY_VIOLATION } from "../config/constants";

export async function processClickEvent({ job }: { job: Job<ClickEventJob> }) {
  const event = job.data;

  try {
    await db
      .insert(clickEvents)
      .values({ ...event, clickedAt: new Date(event.clickedAt) })
      .onConflictDoNothing({ target: clickEvents.eventId });
  } catch (err) {
    // The link was deleted after the click. Retrying cannot help, so drop the event.
    if ((err as { code?: string }).code === FOREIGN_KEY_VIOLATION) {
      logger.warn({ message: "Click dropped, link no longer exists", meta: { eventId: event.eventId } });
      return;
    }
    throw err;
  }
}

export const clickEventsWorker = new Worker<ClickEventJob>(
  CLICK_EVENTS_QUEUE,
  (job) => processClickEvent({ job }),
  queueConnection,
);

clickEventsWorker.on("failed", (job, err) => {
  logger.error({
    message: "Click event failed",
    meta: { eventId: job?.data.eventId, attempt: job?.attemptsMade, error: err.message },
  });
});
