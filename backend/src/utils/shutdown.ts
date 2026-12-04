import type { Server } from "node:http";
import { pool } from "../db";
import { redis } from "../redis/client";
import { logger } from "./logger";

// Must stay below the 5s that tsx watch waits before force-killing.
const SHUTDOWN_TIMEOUT_MS = 3000;

export function registerShutdownHandler(server: Server) {
  let shuttingDown = false;

  async function shutdown(signal: NodeJS.Signals) {
    // The same signal can arrive more than once (terminal and npm both send it).
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info("Shutting down", { signal });

    setTimeout(() => {
      logger.error("Shutdown timed out, forcing exit");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS).unref();

    try {
      // Stop accepting requests and let in-flight ones finish first.
      await new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
      await Promise.all([pool.end(), redis.quit()]);
      process.exit(0);
    } catch (err) {
      logger.error("Shutdown failed", { error: err instanceof Error ? err.message : String(err) });
      process.exit(1);
    }
  }

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}
