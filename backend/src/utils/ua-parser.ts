import type { Request } from "express";
import { UAParser } from "ua-parser-js";

export function extractClickMetadata({ req }: { req: Request }) {
  const userAgent = req.headers["user-agent"] ?? "";

  const parser = new UAParser(userAgent);

  const browser = parser.getBrowser();
  const os = parser.getOS();
  const device = parser.getDevice();

  return {
    browser: browser.name ?? "Unknown",
    operatingSystem: os.name ?? "Unknown",
    deviceType: device.type ?? "desktop",
    referrer: req.headers.referer ?? null,
  };
}
