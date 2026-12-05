import { env } from "../config/env";

const { EMAIL_SERVICE_URL, EMAIL_SERVICE_SECRET } = env;

export const isEmailConfigured = Boolean(EMAIL_SERVICE_URL && EMAIL_SERVICE_SECRET);

const SEND_TIMEOUT_MS = 10_000; // 10 seconds

export async function sendMagicLinkEmail({
  to,
  link,
  expiresInMinutes,
}: {
  to: string;
  link: string;
  expiresInMinutes: number;
}) {
  if (!EMAIL_SERVICE_URL || !EMAIL_SERVICE_SECRET) throw new Error("Email delivery is not configured");

  const notice = `The link works once and expires in ${expiresInMinutes} minutes. If you didn't ask for it, ignore this email.`;

  const res = await fetch(EMAIL_SERVICE_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${EMAIL_SERVICE_SECRET}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      to,
      subject: "Your LilLink login link",
      text: `Log in to LilLink: ${link}\n\n${notice}`,
      html: `<p><a href="${link}">Log in to LilLink</a></p><p>${notice}</p>`,
    }),
    signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
  });

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(`Email service failed (${res.status}): ${body?.error ?? "unreadable response"}`);
  }
}
