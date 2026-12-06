import { env } from "./config/constants";
import { createServer } from "./server";
import { logDependencyStatus } from "./utils/startup";
import { logger } from "./utils/logger";
import { registerShutdownHandler } from "./utils/shutdown";

const app = createServer();
const server = app.listen(env.PORT, () => {
  logger.info({ message: `Server listening on port ${env.PORT}` });
  void logDependencyStatus();
});

registerShutdownHandler({ server });
