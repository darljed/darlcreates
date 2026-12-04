import { EmailTemplatesEditor } from "@/components/admin/email-templates-editor";
import { PageHeader } from "@/components/shell/ui";
import { loadEmailTemplates, loadMeta, EMAILS_KEY } from "@/lib/site-content-store";

export const metadata = { title: "Email templates · Admin" };

// Admin pages are per-request and RBAC-gated; they may block on navigation.
// (A layout's `instant = false` does not cover its child pages.)
export const instant = false;

export default async function AdminEmailsPage() {
  const [doc, meta] = await Promise.all([loadEmailTemplates(), loadMeta(EMAILS_KEY)]);
  return (
    <div className="max-w-4xl space-y-3">
      <PageHeader
        title="Email templates"
        description="The wording of every email the shop sends to customers. Use {{variables}} from each template's list; the preview shows a made-up example and you can send yourself a test."
      />
      <EmailTemplatesEditor initial={doc} meta={meta ?? null} />
    </div>
  );
}
