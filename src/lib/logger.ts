import pino from "pino";
import { env } from "@/lib/env";

const isPretty =
  env.NODE_ENV !== "production" && process.stdout.isTTY === true;

let transport: pino.TransportSingleOptions | undefined;
if (isPretty) {
  try {
    // pino-pretty is optional at runtime so serverless/CI builds never break.
    require.resolve("pino-pretty");
    transport = {
      target: "pino-pretty",
      options: { colorize: true, translateTime: "SYS:HH:MM:ss", ignore: "pid,hostname" },
    };
  } catch {
    transport = undefined;
  }
}

export const logger = pino({
  level: env.NODE_ENV === "test" ? "silent" : env.NODE_ENV === "production" ? "info" : "debug",
  base: undefined,
  ...(transport ? { transport } : {}),
});

export function createLogger(name: string) {
  return logger.child({ name });
}
