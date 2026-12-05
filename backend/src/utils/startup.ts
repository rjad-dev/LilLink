import { getHealthStatus } from "../services/health.service";
import { logger } from "./logger";

export async function logDependencyStatus() {
  const { checks } = await getHealthStatus();

  for (const [name, up] of Object.entries(checks)) {
    if (up) logger.info({ message: `${name}: connected` });
    else logger.error({ message: `${name}: not reachable` });
  }
}
