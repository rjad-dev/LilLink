import { env } from "../config/env";

const { CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN, EMAIL_FROM, EMAIL_FROM_NAME } = env;

export const isEmailConfigured = Boolean(CLOUDFLARE_ACCOUNT_ID && CLOUDFLARE_API_TOKEN && EMAIL_FROM);

const SEND_TIMEOUT_MS = 10_000; // 10 seconds

type SendResponse = {
  success: boolean;
  errors: { code: number; message: string }[];
  result: { permanent_bounces?: string[]; suppressed_recipients?: string[] } | null;
};

export async function sendMagicLinkEmail({
  to,
  link,
  expiresInMinutes,
}: {
  to: string;
  link: string;
  expiresInMinutes: number;
}) {
  if (!isEmailConfigured) throw new Error("Email delivery is not configured");

  const notice = `The link works once and expires in ${expiresInMinutes} minutes. If you didn't ask for it, ignore this email.`;

  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID}/email/sending/send`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${CLOUDFLARE_API_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: { address: EMAIL_FROM, name: EMAIL_FROM_NAME },
        to,
        subject: "Your LilLink login link",
        text: `Log in to LilLink: ${link}\n\n${notice}`,
        html: `<p><a href="${link}">Log in to LilLink</a></p><p>${notice}</p>`,
      }),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    },
  );

  const body = (await res.json().catch(() => null)) as SendResponse | null;
  if (!res.ok || !body?.success) {
    const reason = body?.errors.map((e) => `${e.code} ${e.message}`).join(", ");
    throw new Error(`Cloudflare email failed (${res.status}): ${reason ?? "unreadable response"}`);
  }

  // An undeliverable recipient is reported inside a successful response.
  if (body.result?.permanent_bounces?.length || body.result?.suppressed_recipients?.length) {
    throw new Error("Cloudflare email was not delivered: recipient bounced or is suppressed");
  }
}
