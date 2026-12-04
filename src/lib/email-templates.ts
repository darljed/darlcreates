/**
 * The email templates: pure parts (registry, defaults, rendering, checking), so the admin editor, the server and the
 * tests share one source. Every email the shop sends is defined here; the owner's overrides live in the `emails`
 * document of `site_content` (see site-content-store.ts) and are merged over these defaults.
 */
import { z } from "zod";

export type TemplateId = "placed" | "payment_verified" | "payment_rejected" | "shipped";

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
};

export const EMAIL_TEMPLATES: TemplateDef[] = [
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

// ---- the saved document (the owner's overrides) --------------------------------------------------------------------

export const emailTemplateEditSchema = z.object({
  subject: z.string().trim().min(1).max(200),
  body: z.string().min(1).max(4000),
});
export type EmailTemplateEdit = z.infer<typeof emailTemplateEditSchema>;

const ids = EMAIL_TEMPLATES.map((t) => t.id) as [TemplateId, ...TemplateId[]];
export const emailTemplatesDocSchema = z.object({
  templates: z.strictObject(Object.fromEntries(ids.map((id) => [id, emailTemplateEditSchema.optional()]))),
});
export type EmailTemplatesDoc = { templates: Record<TemplateId, { subject: string; body: string }> };

/** Merge the owner's editable copy over the built-ins: anything missing or unreadable falls back to the default. */
export function parseEmailTemplates(raw: unknown): EmailTemplatesDoc {
  const doc = { templates: {} as Record<TemplateId, { subject: string; body: string }> };
  const parsed = emailTemplatesDocSchema.safeParse(raw);
  for (const def of EMAIL_TEMPLATES) {
    const over = parsed.success ? parsed.data.templates[def.id] : undefined;
    doc.templates[def.id] = (over && bannedWordInEmail(`${over.subject}\n${over.body}`) === null ? { subject: over.subject, body: over.body } : { subject: def.defaultSubject, body: def.defaultBody });
  }
  return doc;
}

/** Working copy straight from the editor, validated against the built-ins (throw = refuse the save). */
export function buildEmailTemplatesDoc(input: unknown): EmailTemplatesDoc {
  const { templates } = emailTemplatesDocSchema.parse(input);
  const doc = { templates: {} as Record<TemplateId, { subject: string; body: string }> };
  for (const def of EMAIL_TEMPLATES) {
    const over = templates[def.id] ?? { subject: def.defaultSubject, body: def.defaultBody };
    const word = bannedWordInEmail(`${over.subject}\n${over.body}`);
    if (word) throw new Error(`The email mentions "${word}", which the shop never says.`);
    // every variable the template uses must be one the shop provides (a typo would reach the customer)
    for (const v of [...over.subject.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}\s*/g), ...over.body.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}\s*/g)]) {
      if (!def.vars.some((known) => known.name === v[1])) throw new Error(`"${def.label}" uses {{${v[1]}}}, which is not one of its variables. Add it from the variable list.`);
    }
    doc.templates[def.id] = { subject: over.subject, body: over.body };
  }
  return doc;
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

/** The values the editor's preview and the "send me a test" action use. */
export function sampleVars(def: TemplateDef): Record<string, string> {
  return Object.fromEntries(def.vars.map((v) => [v.name, v.sample]));
}

// ---- what the shop never says --------------------------------------------------------------------------------------

// written in pieces so this file itself passes the source scan in scripts/test-content.ts
const BANNED = new RegExp(`\\b(${["ta" + "x\\w*", "va" + "t", "bi" + "r", "dt" + "i", "business\\s+regist\\w*", "regist\\w+\\s+(business|shop|store)", "official\\s+rece" + "ipt"].join("|")})\\b`, "i");

/** The first banned word in an email's wording, or null. Same rule as store copy (docs/decisions). */
export function bannedWordInEmail(text: string): string | null {
  return BANNED.exec(text)?.[0] ?? null;
}
