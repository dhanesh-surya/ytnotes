import { z } from "zod";

const emptyToUndefined = (val: unknown) =>
  typeof val === "string" && val.trim() === "" ? undefined : val;

const optionalString = () => z.preprocess(emptyToUndefined, z.string().optional().default(""));

export const serverEnvSchema = z.object({
  NODE_ENV: z.preprocess(
    emptyToUndefined,
    z.enum(["development", "test", "production"]).default("development")
  ),

  APP_URL: z.preprocess(
    emptyToUndefined,
    z.string().url().default("http://localhost:3000")
  ),
  BETTER_AUTH_URL: z.preprocess(
    emptyToUndefined,
    z.string().url().optional().default("")
  ),
  BETTER_AUTH_SECRET: optionalString(),

  MONGODB_URI: optionalString(),
  MONGODB_DB: optionalString(),

  QUEUE_DRIVER: z.preprocess(
    emptyToUndefined,
    z.enum(["auto", "memory", "bull"]).default("auto")
  ),
  UPSTASH_REDIS_URL: optionalString(),
  UPSTASH_REDIS_TOKEN: optionalString(),

  AI_PROVIDER: z.preprocess(
    emptyToUndefined,
    z.enum(["auto", "gemini", "stub"]).default("auto")
  ),
  GEMINI_API_KEY: optionalString(),
  GEMINI_MODEL: z.preprocess(
    emptyToUndefined,
    z.string().default("gemini-2.5-flash")
  ),
  GEMINI_EMBEDDING_MODEL: z.preprocess(
    emptyToUndefined,
    z.string().default("gemini-embedding-001")
  ),

  RESEND_API_KEY: optionalString(),
  RESEND_FROM_EMAIL: z.preprocess(
    emptyToUndefined,
    z.string().default("Lumina <onboarding@resend.dev>")
  ),

  GOOGLE_CLIENT_ID: optionalString(),
  GOOGLE_CLIENT_SECRET: optionalString(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export const env: ServerEnv = serverEnvSchema.parse(process.env);

const DEV_FALLBACK_SECRET = "dev-only-secret-change-me-in-production";

export function authBaseUrl(): string {
  if (env.BETTER_AUTH_URL) return env.BETTER_AUTH_URL;
  if (process.env.VERCEL) {
    if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
      return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
    }
    if (process.env.VERCEL_URL) {
      return `https://${process.env.VERCEL_URL}`;
    }
  }
  if (process.env.APP_URL) return env.APP_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return env.APP_URL;
}

export function trustedAuthOrigins(): string[] {
  const origins = new Set<string>([authBaseUrl(), env.APP_URL]);
  if (env.BETTER_AUTH_URL) origins.add(env.BETTER_AUTH_URL);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  if (process.env.VERCEL_URL) {
    origins.add(`https://${process.env.VERCEL_URL}`);
  }
  if (process.env.VERCEL_BRANCH_URL) {
    origins.add(`https://${process.env.VERCEL_BRANCH_URL}`);
  }
  return Array.from(origins);
}

export function betterAuthSecret(): string {
  if (env.BETTER_AUTH_SECRET) return env.BETTER_AUTH_SECRET;
  if (env.NODE_ENV === "production") {
    throw new Error(
      "BETTER_AUTH_SECRET must be set in production. Generate one with: npx @better-auth/cli generate"
    );
  }
  return DEV_FALLBACK_SECRET;
}

export function redisConfigured(): boolean {
  return Boolean(env.UPSTASH_REDIS_URL && env.UPSTASH_REDIS_TOKEN);
}

export function queueDriver(): "bull" | "memory" {
  if (env.QUEUE_DRIVER === "memory") return "memory";
  if (env.QUEUE_DRIVER === "bull") return "bull";
  return redisConfigured() ? "bull" : "memory";
}

export function aiProviderId(): "gemini" | "stub" {
  if (env.AI_PROVIDER === "gemini") return "gemini";
  if (env.AI_PROVIDER === "stub") return "stub";
  return env.GEMINI_API_KEY ? "gemini" : "stub";
}

export function googleOAuthConfigured(): boolean {
  return Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
}

export function emailTransport(): "resend" | "console" {
  return env.RESEND_API_KEY ? "resend" : "console";
}

/**
 * Called lazily by server code that cannot run without external services,
 * so that `next build` / lint / unit tests never crash on missing env.
 */
export function assertRuntimeConfig(): void {
  const missing: string[] = [];
  if (!env.MONGODB_URI) missing.push("MONGODB_URI");
  if (queueDriver() === "bull" && !redisConfigured())
    missing.push("UPSTASH_REDIS_URL", "UPSTASH_REDIS_TOKEN");
  if (aiProviderId() === "gemini" && !env.GEMINI_API_KEY)
    missing.push("GEMINI_API_KEY");
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(", ")}. ` +
        `Copy .env.example to .env and fill in the values.`
    );
  }
}
