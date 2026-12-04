import { env } from "../config/env";

// Shared BullMQ connection config. Queues and Workers should both use this
// so they share the same Redis connection settings.
export const queueConnection = {
  connection: {
    url: env.REDIS_URL,
    maxRetriesPerRequest: null,
  },
};
