import { Queue } from "bullmq";
import { queueConnection } from "./connection";
import { CLICK_EVENTS_QUEUE } from "../config/constants";

export type ClickEventJob = {
  eventId: string;
  urlId: string;
  visitorHash: string;
  country: string | null;
  deviceType: string;
  browser: string;
  operatingSystem: string;
  referrer: string | null;
  clickedAt: string; // ISO time
};

const clickEventsQueue = new Queue<ClickEventJob>(CLICK_EVENTS_QUEUE, {
  ...queueConnection,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  },
});

export const enqueueClickEvent = ({ event }: { event: ClickEventJob }) =>
  // The event id as job id means the same click is never queued twice.
  clickEventsQueue.add("click", event, { jobId: event.eventId });

export const closeClickEventsQueue = () => clickEventsQueue.close();
