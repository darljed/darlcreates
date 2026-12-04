import nodemailer, { type Transporter } from "nodemailer";

/**
 * Order email notifications. Degrades gracefully: if SMTP isn't configured,
 * logs to the server console (dev) instead of throwing. Never blocks a mutation.
 * Wording is templated: every email is defined in lib/email-templates.ts (registry + rendering) and may be overridden
 * by the owner in Admin → Email templates (the `emails` document of site_content).
 */
import { loadEmailTemplates } from "./site-content-store";
import { renderTemplate, templateById, type RenderedEmail, type TemplateId } from "./email-templates";

const host = process.env.SMTP_HOST;
const port = Number(process.env.SMTP_PORT ?? "587");
const smtpUser = process.env.SMTP_USER;
const smtpPass = process.env.SMTP_PASSWORD;
const from = process.env.EMAIL_FROM ?? "Darl Creates <no-reply@darlcreates.local>";

function isEmailConfigured() {
  return Boolean(host && smtpUser && smtpPass);
}

let _transport: Transporter | null = null;
function transport() {
  _transport ??= nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user: smtpUser, pass: smtpPass },
  });
  return _transport;
}

export async function sendEmail(to: string, subject: string, text: string) {
  if (!isEmailConfigured()) {
    console.log(`[email:dev] to=${to} subject="${subject}"\n${text}`);
    return;
  }
  try {
    await transport().sendMail({ from, to, subject, text });
  } catch (err) {
    // Notifications are best-effort; never fail the order mutation.
    console.error("[email] send failed:", err);
  }
}

/**
 * Send one order email: the owner's template (or the default) rendered with the given variables.
 * Never sends to a missing address; never blocks the caller.
 */
export async function sendOrderEmail(to: string | null | undefined, id: TemplateId, vars: Record<string, string> = {}): Promise<void> {
  if (!to) return;
  const doc = await loadEmailTemplates();
  const def = templateById(id);
  const saved = doc.templates[id];
  const text: RenderedEmail = renderTemplate(saved ?? { subject: def.defaultSubject, body: def.defaultBody }, vars);
  await sendEmail(to, text.subject, text.body);
}
