import { Resend } from "resend";
import { env, emailTransport } from "@/lib/env";
import { createLogger } from "@/lib/logger";

const log = createLogger("mailer");

let resend: Resend | null = null;

export async function sendEmail(opts: { to: string; subject: string; html: string }): Promise<void> {
  if (emailTransport() === "console") {
    log.info(
      { to: opts.to, subject: opts.subject, hint: "Set RESEND_API_KEY to send real emails" },
      `[email:console] ${opts.html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}`
    );
    return;
  }
  resend ??= new Resend(env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: env.RESEND_FROM_EMAIL as `${string}@${string}`,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
  });
  if (error) throw new Error(`Failed to send email: ${error.message}`);
}

function layout(title: string, body: string, actionLabel: string, actionUrl: string) {
  return `<!doctype html><html><body style="font-family:sans-serif;background:#f4f4f5;padding:24px">
  <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:32px">
    <h2 style="margin:0 0 8px">Lumina</h2>
    <h3 style="margin:0 0 16px;font-weight:500">${title}</h3>
    <p style="color:#52525b">${body}</p>
    <p style="margin:24px 0"><a href="${actionUrl}" style="background:#18181b;color:#fff;text-decoration:none;padding:10px 18px;border-radius:8px;display:inline-block">${actionLabel}</a></p>
    <p style="color:#a1a1aa;font-size:12px">If the button doesn't work, paste this link into your browser:<br/>${actionUrl}</p>
  </div></body></html>`;
}

export function verificationEmailHtml(url: string) {
  return layout(
    "Confirm your email",
    "You're almost in. Confirm this address to keep your learning workspace safe.",
    "Confirm email",
    url
  );
}

export function resetPasswordEmailHtml(url: string) {
  return layout(
    "Reset your password",
    "We received a request to reset your password. This link expires in 1 hour.",
    "Reset password",
    url
  );
}
