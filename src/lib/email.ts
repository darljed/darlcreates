import nodemailer, { type Transporter } from "nodemailer";

/**
 * Order email notifications. Degrades gracefully: if SMTP isn't configured,
 * logs to the server console (dev) instead of throwing. Never blocks a mutation.
 * Wording is templated and designed: every email is defined in lib/email-templates.ts (registry, rendering, the HTML
 * design) and may be overridden by the owner in Admin → Email templates (the `emails` document of site_content). The
 * shared header/footer identity comes from Store & footer and Logos & branding; an absolute logo link needs
 * EMAIL_PUBLIC_URL (configuration.md).
 */
import { BUSINESS } from "./business";
import { loadBranding, loadEmailTemplates, loadSiteInfo } from "./site-content-store";
import { absoluteUrl } from "./seo";
import { renderEmailHtml, renderTemplate, templateById, type TemplateId } from "./email-templates";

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

export async function sendEmail(to: string, subject: string, text: string, html?: string) {
  if (!isEmailConfigured()) {
    console.log(`[email:dev] to=${to} subject="${subject}"\n${text}`);
    return;
  }
  try {
    await transport().sendMail({ from, to, subject, text, ...(html ? { html } : {}) });
  } catch (err) {
    // Notifications are best-effort; never fail the order mutation.
    console.error("[email] send failed:", err);
  }
}

/** The shop's name, contact line and logo URL for the email design (Admin → Store & footer / Logos & branding). */
async function emailIdentity(): Promise<{ shopName: string; contactLine: string; logoUrl: string | null }> {
  const [info, brand] = await Promise.all([loadSiteInfo(), loadBranding()]);
  const s = info.store;
  const contact = [s.email || BUSINESS.contactEmail, s.phone, s.address].filter(Boolean).join(" · ");
  // the logo must be absolute (siteUrl is the public origin, BETTER_AUTH_URL) to survive the customer's inbox
  const src = brand.logos.horizontal ? "/api/files/" + brand.logos.horizontal.key : "/brand/logo-horizontal.png";
  return { shopName: s.name || BUSINESS.name, contactLine: contact || BUSINESS.contactEmail, logoUrl: absoluteUrl(src) };
}

/**
 * Send one order email: the owner's template (or the default) rendered with the given variables.
 * Never sends to a missing address; never blocks the caller.
 */
export async function sendOrderEmail(to: string | null | undefined, id: TemplateId, vars: Record<string, string> = {}): Promise<void> {
  if (!to) return;
  // one round for the templates, the shop identity and the logo
  const [doc, identity] = await Promise.all([loadEmailTemplates(), emailIdentity()]);
  const def = templateById(id);
  const saved = doc.templates[id];
  const t = renderTemplate(saved ?? { subject: def.defaultSubject, body: def.defaultBody }, vars);
  // a template's built-in link (the welcome email's How-to-order button) is resolved against the public origin
  const cta = def.cta ? { label: def.cta.label, url: absoluteUrl(def.cta.path) } : null;
  const html = renderEmailHtml({ body: t.body, layout: doc.layout, ...identity, cta, vars });
  const text = cta ? `${t.body}\n\n${cta.label}: ${cta.url}` : t.body;
  await sendEmail(to, t.subject, text, html);
}
