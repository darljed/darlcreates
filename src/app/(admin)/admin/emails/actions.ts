"use server";

/**
 * Email templates (Admin → Email templates). Thin checked wrappers over the store (site_content "emails" document);
 * the wording rules live in lib/email-templates.ts and are exercised by scripts/test-email-templates.ts.
 */
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/session";
import { loadEmailTemplates, resetEmailTemplates, saveEmailTemplates, EMAILS_KEY, loadMeta } from "@/lib/site-content-store";
import { sendOrderEmail } from "@/lib/email";
import { EMAIL_TEMPLATES, sampleVars, templateById, type TemplateId } from "@/lib/email-templates";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

const layoutSchema = z.object({
  header: z.string().trim().max(200).optional().default(""),
  footer: z.string().max(500).optional().default(""),
});

const saveSchema = z.object({
  templates: z.object({
    placed: z.object({ subject: z.string().max(200), body: z.string().max(4000) }),
    payment_verified: z.object({ subject: z.string().max(200), body: z.string().max(4000) }),
    payment_rejected: z.object({ subject: z.string().max(200), body: z.string().max(4000) }),
    shipped: z.object({ subject: z.string().max(200), body: z.string().max(4000) }),
  }),
  layout: layoutSchema.optional(),
});

const isTemplateId = (s: string): s is TemplateId => EMAIL_TEMPLATES.some((t) => t.id === s);

export async function saveEmailTemplatesAction(input: unknown): Promise<Result<{ meta: Awaited<ReturnType<typeof loadMeta>> }>> {
  const admin = await requireAdmin();
  const p = saveSchema.safeParse(input);
  if (!p.success) return { ok: false, error: "Check the subjects and bodies — something is missing or too long." };
  try {
    await saveEmailTemplates(p.data, admin.id);
    revalidatePath("/admin/emails");
    return { ok: true, meta: await loadMeta(EMAILS_KEY) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not save the templates." };
  }
}

/** Restore one template to the shop's built-in wording (the others keep their overrides). */
export async function resetEmailTemplateAction(input: unknown): Promise<Result> {
  const admin = await requireAdmin();
  const p = z.object({ id: z.string() }).safeParse(input);
  if (!p.success || !isTemplateId(p.data.id)) return { ok: false, error: "Unknown template." };
  try {
    const doc = await loadEmailTemplates();
    // keep the shared header and footer: only the one template goes back to its built-in wording
    await saveEmailTemplates({ templates: { ...doc.templates, [p.data.id]: undefined }, layout: doc.layout }, admin.id);
    revalidatePath("/admin/emails");
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not restore the template." };
  }
}

/** Send the template to the owner's own email with the sample values — a last look before the customers get it. */
export async function sendTemplateTestAction(input: unknown): Promise<Result> {
  const admin = await requireAdmin();
  const p = z.object({ id: z.string() }).safeParse(input);
  if (!p.success || !isTemplateId(p.data.id)) return { ok: false, error: "Unknown template." };
  try {
    await sendOrderEmail(admin.email, p.data.id, sampleVars(templateById(p.data.id)));
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not send the test." };
  }
}

/** Discard every override; all four templates go back to the built-in wording. */
export async function resetEmailTemplatesAction(): Promise<Result> {
  await requireAdmin();
  await resetEmailTemplates();
  revalidatePath("/admin/emails");
  return { ok: true };
}
