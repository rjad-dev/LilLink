import { env } from "./config/env";
import { createServer } from "./server";
import { logger } from "./utils/logger";

const app = createServer();

app.listen(env.PORT, () => {
  logger.info(`Server listening on port ${env.PORT}`);
});
