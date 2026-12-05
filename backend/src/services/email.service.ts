import { Resend } from "resend";
import { env } from "../config/env";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

export async function sendMagicLinkEmail(to: string, link: string, expiresInMinutes: number) {
  if (!resend) throw new Error("Email delivery is not configured");

  const notice = `The link works once and expires in ${expiresInMinutes} minutes. If you didn't ask for it, ignore this email.`;

  // Resend reports failures in `error` instead of throwing.
  const { error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: "Your LilLink login link",
    text: `Log in to LilLink: ${link}\n\n${notice}`,
    html: `<p><a href="${link}">Log in to LilLink</a></p><p>${notice}</p>`,
  });

  if (error) throw new Error(`Resend failed: ${error.message}`);
}
