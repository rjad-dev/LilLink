import { env } from "../config/constants";

export const queueConnection = {
  connection: {
    url: env.REDIS_URL,
    maxRetriesPerRequest: null,
  },
};
