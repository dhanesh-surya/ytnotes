import { describe, expect, it } from "vitest";
import { serverEnvSchema } from "@/lib/env";

describe("serverEnvSchema", () => {
  it("treats empty string environment variables as unset defaults", () => {
    const parsed = serverEnvSchema.parse({
      NODE_ENV: "",
      APP_URL: "",
      BETTER_AUTH_URL: "",
      BETTER_AUTH_SECRET: "",
      MONGODB_URI: "",
      MONGODB_DB: "",
      QUEUE_DRIVER: "",
      UPSTASH_REDIS_URL: "",
      UPSTASH_REDIS_TOKEN: "",
      AI_PROVIDER: "",
      GEMINI_API_KEY: "",
      GEMINI_MODEL: "",
      GEMINI_EMBEDDING_MODEL: "",
      RESEND_API_KEY: "",
      RESEND_FROM_EMAIL: "",
      GOOGLE_CLIENT_ID: "",
      GOOGLE_CLIENT_SECRET: "",
    });

    expect(parsed.NODE_ENV).toBe("development");
    expect(parsed.APP_URL).toBe("http://localhost:3000");
    expect(parsed.BETTER_AUTH_URL).toBe("");
    expect(parsed.BETTER_AUTH_SECRET).toBe("");
    expect(parsed.MONGODB_URI).toBe("");
    expect(parsed.QUEUE_DRIVER).toBe("auto");
    expect(parsed.AI_PROVIDER).toBe("auto");
    expect(parsed.GEMINI_MODEL).toBe("gemini-2.5-flash");
  });

  it("rejects non-empty invalid URLs", () => {
    expect(() =>
      serverEnvSchema.parse({
        APP_URL: "not-a-url",
      })
    ).toThrow();

    expect(() =>
      serverEnvSchema.parse({
        BETTER_AUTH_URL: "not-a-url",
      })
    ).toThrow();
  });
});
