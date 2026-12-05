import { env } from "../config/env";

export const queueConnection = {
  connection: {
    url: env.REDIS_URL,
    maxRetriesPerRequest: null,
  },
};
