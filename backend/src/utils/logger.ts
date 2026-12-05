type LogLevel = "info" | "warn" | "error";

type LogParams = { message: string; meta?: Record<string, unknown> };

function log({ level, message, meta }: LogParams & { level: LogLevel }) {
  const entry = {
    level,
    message,
    time: new Date().toISOString(),
    ...(meta ?? {}),
  };
  const line = JSON.stringify(entry);

  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  info: (params: LogParams) => log({ level: "info", ...params }),
  warn: (params: LogParams) => log({ level: "warn", ...params }),
  error: (params: LogParams) => log({ level: "error", ...params }),
};
