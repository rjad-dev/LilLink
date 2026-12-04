import { env } from "./config/env";
import { createServer } from "./server";
import { logger } from "./utils/logger";
import { registerShutdownHandler } from "./utils/shutdown";

const app = createServer();

const server = app.listen(env.PORT, () => {
  logger.info(`Server listening on port ${env.PORT}`);
});

registerShutdownHandler(server);
