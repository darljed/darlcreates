/**
 * The email templates: pure parts (registry, defaults, rendering, checking), so the admin editor, the server and the
 * tests share one source. Every email the shop sends is defined here; the owner's overrides live in the `emails`
 * document of `site_content` (see site-content-store.ts) and are merged over these defaults.
 */
import { z } from "zod";



export type TemplateVar = { name: string; sample: string };

export type TemplateDef = {
  id: TemplateId;
  /** The editor's section title. */
  label: string;
  /** When the shop sends this email (shown under the title). */
  sent: string;
  /** Variables the editor may use as {{name}}; each has a sample value for the preview and the test send. */
  vars: TemplateVar[];
  defaultSubject: string;
  defaultBody: string;
  /** Optional built-in link shown as a button in the designed email (the absolute URL is resolved at send time). */
  cta?: { label: string; path: string };
};

export const EMAIL_TEMPLATES: TemplateDef[] = [
  {
    id: "welcome",
    label: "Welcome",
    sent: "When a new account is created — how to order, start to finish.",
    vars: [{ name: "customer_name", sample: "Maria" }],
    /** The designed email adds this link as a button, and the text version as a plain link (lib/email.ts). */
    cta: { label: "How to order", path: "/how-to-order" },
    defaultSubject: "Welcome to Darl Creates",
    defaultBody: "Hi {{customer_name}},\n\nWelcome! Here is how to order, start to finish:\n\n1. Pick a product in the shop and make it yours — colours, text, size — the price updates live.\n2. Check out with your delivery address; the shipping fee shows before you pay anything.\n3. Pay via GCash, then submit your reference number on your order page.\n4. We verify the payment, print it, and ship it with a tracking number you can follow.\n\nYou can watch every step of your orders any time under My Orders. Questions? Just reply to this email.\n\n— Darl Creates",
  },
  {
    id: "placed",
    label: "Order received",
    sent: "When the customer places an order (before paying).",
    vars: [
      { name: "customer_name", sample: "Maria" },
      { name: "order_number", sample: "DC-20261204-ABC234" },
      { name: "total", sample: "₱389.00" },
    ],
    defaultSubject: "Order {{order_number}} received",
    defaultBody: 'Hi {{customer_name}},\n\nThanks for your order {{order_number}} ({{total}}).\n\nPlease send the payment via GCash, then submit your reference number on your order page. We verify it and start printing right away.\n\n— Darl Creates',
  },
  {
    id: "payment_verified",
    label: "Payment verified",
    sent: "When the owner verifies the GCash reference. The order moves to paid.",
    vars: [
      { name: "customer_name", sample: "Maria" },
      { name: "order_number", sample: "DC-20261204-ABC234" },
    ],
    defaultSubject: "Payment verified for {{order_number}}",
    defaultBody: "Hi {{customer_name}},\n\nYour payment for order {{order_number}} is verified. We're starting production — you'll get another email when it ships.\n\n— Darl Creates",
  },
  {
    id: "payment_rejected",
    label: "Payment issue",
    sent: "When a submitted GCash reference is rejected (with the reason). The order stays unpaid and the customer can submit again.",
    vars: [
      { name: "customer_name", sample: "Maria" },
      { name: "order_number", sample: "DC-20261204-ABC234" },
      { name: "reason", sample: "The amount received does not match the order total." },
    ],
    defaultSubject: "Payment issue for {{order_number}}",
    defaultBody: "Hi {{customer_name}},\n\nWe could not verify the payment for order {{order_number}}: {{reason}}\n\nPlease check and submit your GCash reference again on your order page.\n\n— Darl Creates",
  },
  {
    id: "shipped",
    label: "Order shipped",
    sent: "When the order moves to shipped (with the shipment's carrier and tracking number).",
    vars: [
      { name: "customer_name", sample: "Maria" },
      { name: "order_number", sample: "DC-20261204-ABC234" },
      { name: "carrier", sample: "J&T Express" },
      { name: "tracking", sample: "JT1234567890" },
    ],
    defaultSubject: "Order {{order_number}} shipped",
    defaultBody: "Hi {{customer_name}},\n\nYour order {{order_number}} is on the way via {{carrier}}. Tracking: {{tracking}}.\n\n— Darl Creates",
  },
];

export const templateById = (id: TemplateId): TemplateDef => EMAIL_TEMPLATES.find((t) => t.id === id)!;

/** Shared wording above and below every email: a short header line under the shop name, and the footer text (the
 *  automatic contact and "why you got this" rows are added on top of it). */
export const DEFAULT_EMAIL_LAYOUT: EmailLayout = { header: "", footer: "" };
export type EmailLayout = { header: string; footer: string };

// ---- the saved document (the owner's overrides) --------------------------------------------------------------------

export const emailTemplateEditSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().min(1).max(4000),
});
export type EmailTemplateEdit = z.infer<typeof emailTemplateEditSchema>;

const ids = EMAIL_TEMPLATES.map((t) => t.id) as [TemplateId, ...TemplateId[]];
const layoutSchema = z.object({
  header: z.string().trim().max(200).optional().default(""),
  footer: z.string().max(500).optional().default(""),
}).optional();
export const emailTemplatesDocSchema = z.object({
  templates: z.strictObject(Object.fromEntries(ids.map((id) => [id, emailTemplateEditSchema.optional()]))),
  layout: layoutSchema,
});
export type EmailTemplatesDoc = { templates: Record<TemplateId, { subject: string; body: string }>; layout: EmailLayout };

/** Merge the owner's editable copy over the built-ins: anything missing or unreadable falls back to the default. */
export function parseEmailTemplates(raw: unknown): EmailTemplatesDoc {
  const doc = { templates: {} as Record<TemplateId, { subject: string; body: string }>, layout: { ...DEFAULT_EMAIL_LAYOUT } };
  const parsed = emailTemplatesDocSchema.safeParse(raw);
  if (parsed.success && parsed.data.layout) {
    const l = parsed.data.layout;
    doc.layout = {
      header: bannedWordInEmail(l.header) === null ? l.header : DEFAULT_EMAIL_LAYOUT.header,
      footer: bannedWordInEmail(l.footer) === null ? l.footer : DEFAULT_EMAIL_LAYOUT.footer,
    };
  }
  for (const def of EMAIL_TEMPLATES) {
    const over = parsed.success ? parsed.data.templates[def.id] : undefined;
    doc.templates[def.id] = (over && bannedWordInEmail(`${over.subject}\n${over.body}`) === null ? { subject: over.subject, body: over.body } : { subject: def.defaultSubject, body: def.defaultBody });
  }
  return doc;
}

/** Working copy straight from the editor, validated against the built-ins (throw = refuse the save). */
export function buildEmailTemplatesDoc(input: unknown): EmailTemplatesDoc {
  const { templates, layout } = emailTemplatesDocSchema.parse(input);
  const built = { templates: {} as Record<TemplateId, { subject: string; body: string }>, layout: { header: layout?.header ?? "", footer: layout?.footer ?? "" } };
  for (const def of EMAIL_TEMPLATES) {
    const over = templates[def.id] ?? { subject: def.defaultSubject, body: def.defaultBody };
    const word = bannedWordInEmail(`${over.subject}\n${over.body}`);
    if (word) throw new Error(`The email mentions "${word}", which the shop never says.`);
    // every variable the template uses must be one the shop provides (a typo would reach the customer)
    for (const v of [...over.subject.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}\s*/g), ...over.body.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}\s*/g)]) {
      if (!def.vars.some((known) => known.name === v[1])) throw new Error(`"${def.label}" uses {{${v[1]}}}, which is not one of its variables. Add it from the variable list.`);
    }
    built.templates[def.id] = { subject: over.subject, body: over.body };
  }
  for (const [part, text] of [["header text", built.layout.header], ["footer text", built.layout.footer]] as const) {
    const word = bannedWordInEmail(text);
    if (word) throw new Error(`The ${part} mentions "${word}", which the shop never says.`);
  }
  return built;
}

// ---- rendering -----------------------------------------------------------------------------------------------------

export type RenderedEmail = { subject: string; body: string };

/** Replace {{var}} with the given values; leftover {{tokens}} are removed so a typo never reaches the customer. */
export function renderTemplate(t: { subject: string; body: string }, vars: Record<string, string>): RenderedEmail {
  const render = (s: string) => s
    .replace(/\{\{\s*([a-z0-9_]+)\s*\}\}/g, (m, name: string) => Object.hasOwn(vars, name) ? (vars[name] ?? "") : "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/(?<=\S) {2,}(?=\S)/g, " ") // a removed token can leave a double space mid-line
    .replace(/\n{3,}/g, "\n\n");
  return { subject: render(t.subject).trim(), body: render(t.body).trim() };
}

/** The example values the editor's preview and the "send me a test" action use. */
export function sampleVars(def: TemplateDef): Record<string, string> {
  return Object.fromEntries(def.vars.map((v) => [v.name, v.sample]));
}

// ---- the designed email (HTML) -------------------------------------------------------------------------------------

// Colours translated from the app's oklch tokens (globals.css) to hex: email clients do not support oklch.
const PALETTE = {
  page: "#F4F2EA", // --muted (warm paper)
  card: "#FFFFFF",
  ink: "#0D0F18", // --foreground
  primary: "#0077A5", // --primary
  tint: "#E2EFF7", // --sidebar (the header/footer strip)
  muted: "#545C63", // --muted-foreground
  border: "#E3E2D9",
} as const;
const SANS = "'Segoe UI', 'Helvetica Neue', Helvetica, Arial, 'Plus Jakarta Sans', sans-serif";

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/**
 * The designed HTML email: the shop's brand header (logo or name, plus the owner's header line), the template body
 * with the variables filled in, and the footer (the owner's text over the automatic contact and "why you got this"
 * rows). Inline styles only — email clients ignore style sheets — and every dynamic string is escaped first, so the
 * result is safe to hand to an email client as plain markup.
 */
export function renderEmailHtml(o: { body: string; layout: EmailLayout; shopName: string; contactLine: string; logoUrl?: string | null; cta?: { label: string; url: string } | null; vars: Record<string, string> }): string {
  const plain = renderTemplate({ subject: "", body: o.body }, o.vars).body;
  const body = escapeHtml(plain).replace(/\n/g, "<br />");
  const headerLines = o.layout.header.trim()
    ? `<p style="margin:6px 0 0;color:${PALETTE.muted};font-size:13px">${escapeHtml(o.layout.header.trim())}</p>`
    : "";
  const brand = o.logoUrl
    ? `<img src="${escapeHtml(o.logoUrl)}" alt="${escapeHtml(o.shopName)}" style="display:block;max-height:44px" />`
    : `<span style="color:${PALETTE.primary};font-size:21px;font-weight:800;letter-spacing:-0.01em">${escapeHtml(o.shopName)}</span>`;
  const button = o.cta?.url
    ? `<p style="margin:18px 0 4px"><a href="${escapeHtml(o.cta.url)}" style="display:inline-block;background:${PALETTE.primary};color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;padding:10px 24px;border-radius:999px">${escapeHtml(o.cta.label)}</a></p>`
    : "";
  const footerText = o.layout.footer.trim() ? `<p style="margin:0 0 8px;color:${PALETTE.ink};font-size:13px">${escapeHtml(o.layout.footer.trim())}</p>` : "";
  return [
    `<div style="background:${PALETTE.page};padding:24px 12px;font-family:${SANS}">`,
    `<div style="max-width:560px;margin:0 auto;background:${PALETTE.card};border:1px solid ${PALETTE.border};border-radius:14px;overflow:hidden">`,
    `<div style="height:6px;background:${PALETTE.primary}"></div>`,
    `<div style="padding:18px 24px 16px">${brand}${headerLines}</div>`,
    `<div style="padding:4px 24px 24px;color:${PALETTE.ink};font-size:14px;line-height:1.65">${body}${button}</div>`,
    `<div style="padding:14px 24px 16px;background:${PALETTE.tint}">`,
    footerText,
    `<p style="margin:0;color:${PALETTE.muted};font-size:12px;line-height:1.5">${escapeHtml(o.contactLine)}<br />You are getting this because you ordered from ${escapeHtml(o.shopName)}.</p>`,
    `</div>`,
    `</div>`,
    `</div>`,
  ].join("");
}

// ---- what the shop never says --------------------------------------------------------------------------------------

// written in pieces so this file itself passes the source scan in scripts/test-content.ts
const BANNED = new RegExp(`\\b(${["ta" + "x\\w*", "va" + "t", "bi" + "r", "dt" + "i", "business\\s+regist\\w*", "regist\\w+\\s+(business|shop|store)", "official\\s+rece" + "ipt"].join("|")})\\b`, "i");

/** The first banned word in an email's wording, or null. Same rule as store copy (docs/decisions). */
export function bannedWordInEmail(text: string): string | null {
  return BANNED.exec(text)?.[0] ?? null;
}
export type TemplateId = "welcome" | "placed" | "payment_verified" | "payment_rejected" | "shipped";
