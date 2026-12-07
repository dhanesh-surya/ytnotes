import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { headers } from "next/headers";
import { getMongoDb } from "@/lib/db";
import {
  env,
  authBaseUrl,
  betterAuthSecret,
  googleOAuthConfigured,
  trustedAuthOrigins,
} from "@/lib/env";
import { sendEmail, verificationEmailHtml, resetPasswordEmailHtml } from "@/lib/mailer";
import { AppError } from "@/lib/errors";

export function createAuth(db: Awaited<ReturnType<typeof getMongoDb>>) {
  return betterAuth({
    appName: "Lumina",
    baseURL: authBaseUrl(),
    trustedOrigins: trustedAuthOrigins(),
    secret: betterAuthSecret(),
    database: mongodbAdapter(db, { transaction: false }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 10,
      maxPasswordLength: 128,
      resetPasswordTokenExpiresIn: 60 * 60,
      revokeSessionsOnPasswordReset: true,
      autoSignIn: true,
    },
    emailVerification: {
      sendVerificationEmail: async ({ user, url }: { user: { email: string }; url: string }) => {
        await sendEmail({
          to: user.email,
          subject: "Confirm your Lumina account",
          html: verificationEmailHtml(url),
        });
      },
      autoSignInAfterVerification: true,
    },
    email: {
      sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => {
        await sendEmail({
          to: user.email,
          subject: "Reset your Lumina password",
          html: resetPasswordEmailHtml(url),
        });
      },
    },
    session: {
      cookieCache: {
        enabled: false,
      },
    },
    plugins: [admin({ defaultRole: "user" })],
    ...(googleOAuthConfigured()
      ? {
          socialProviders: {
            google: {
              clientId: env.GOOGLE_CLIENT_ID,
              clientSecret: env.GOOGLE_CLIENT_SECRET,
            },
          },
        }
      : {}),
  });
}

export type Auth = ReturnType<typeof createAuth>;

let authSingleton: Auth | null = null;

/** Lazily initializes better-auth after the Mongo connection exists. */
export async function getAuth(): Promise<Auth> {
  if (authSingleton) return authSingleton;
  const db = await getMongoDb();
  authSingleton = createAuth(db);
  return authSingleton;
}

export interface CurrentUser {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  role: string;
  image?: string | null;
}

export async function getSessionUser(): Promise<CurrentUser | null> {
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const user = session.user as CurrentUser & Record<string, unknown>;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    emailVerified: Boolean(user.emailVerified),
    role: typeof user.role === "string" ? user.role : "user",
    image: user.image,
  };
}

export async function requireUser(): Promise<CurrentUser> {
  const user = await getSessionUser();
  if (!user) throw AppError.unauthorized();
  return user;
}

export async function requireRole(role: "admin"): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== role) throw AppError.forbidden(`Requires role: ${role}`);
  return user;
}
