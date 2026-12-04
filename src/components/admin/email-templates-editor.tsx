"use client";

/**
 * Admin → Email templates: the owner's wording for every email the shop sends. A shared header & footer panel sets the
 * brand framing of all emails; each template is one panel with two tabs — "Edit" (subject and body, {{variables}} as
 * click-to-insert chips) and "How customers see it", which renders the designed email (brand header, body, footer)
 * exactly as it arrives. One Save writes the whole set; the rules (variables exist, no banned wording) are checked
 * again on the server (lib/email-templates.ts) and an unfilled or forbidden template never reaches a customer.
 */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, RotateCcw, Save, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "@/components/shell/ui";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/confirm-provider";
import { EMAIL_TEMPLATES, renderEmailHtml, renderTemplate, sampleVars, templateById, type TemplateId } from "@/lib/email-templates";
import { resetEmailTemplateAction, resetEmailTemplatesAction, saveEmailTemplatesAction, sendTemplateTestAction } from "@/app/(admin)/admin/emails/actions";

type Edit = { subject: string; body: string };
type LayoutEdit = { header: string; footer: string };

export function EmailTemplatesEditor({ initial, meta }: {
  initial: { templates: Record<TemplateId, Edit>; layout: LayoutEdit };
  meta: { updatedAt: Date | null; updatedByName: string | null } | null;
}) {
  const router = useRouter();
  const [templates, setTemplates] = useState(initial.templates);
  const [layout, setLayout] = useState(initial.layout);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confirm = useConfirm();

  const upd = (id: TemplateId, patch: Partial<Edit>) => setTemplates((p) => ({ ...p, [id]: { ...p[id], ...patch } }));

  function save() {
    setBusy("save");
    start(async () => {
      const r = await saveEmailTemplatesAction({ templates, layout });
      setBusy(null);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Email templates saved");
      router.refresh();
    });
  }

  async function restoreOne(id: TemplateId) {
    const def = templateById(id);
    if (!(await confirm({ title: `Restore "${def.label}" to the shop's wording?`, description: "Your edits to this one email are lost. The header and footer stay.", confirmLabel: "Restore", destructive: true }))) return;
    setBusy(id);
    start(async () => {
      const r = await resetEmailTemplateAction({ id });
      setBusy(null);
      if (!r.ok) { toast.error(r.error); return; }
      setTemplates((p) => ({ ...p, [id]: { subject: def.defaultSubject, body: def.defaultBody } }));
      toast.success("Restored.");
    });
  }

  async function sendTest(id: TemplateId) {
    setBusy(`test:${id}`);
    start(async () => {
      const r = await sendTemplateTestAction({ id });
      setBusy(null);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success(`Test sent to your account's email — the ${templateById(id).label.toLowerCase()} example. (With no SMTP set up, it appears in the server console.)`);
    });
  }

  async function restoreAll() {
    if (!(await confirm({ title: "Restore every email to the built-in wording?", description: "All four templates and the shared header and footer go back to the shop's defaults.", confirmLabel: "Restore", destructive: true }))) return;
    start(async () => {
      const r = await resetEmailTemplatesAction();
      if (!r.ok) { toast.error(r.error); return; }
      window.location.reload();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={save} disabled={pending}>
          {busy === "save" ? <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> : <Save className="mr-2 size-4" aria-hidden />}
          Save templates
        </Button>
        <Button variant="outline" onClick={restoreAll} disabled={pending}>
          <RotateCcw className="mr-2 size-4" aria-hidden />
          Restore all defaults
        </Button>
        <span className="text-xs text-muted-foreground">
          {meta?.updatedAt ? `Last saved ${meta.updatedAt.toLocaleDateString("en-PH")} by ${meta.updatedByName ?? "you"}` : "Still the shop's built-in wording"}
        </span>
      </div>

      <Panel
        title="Header & footer"
        description="Framing shared by every email. The logo, the shop name and the contact line come from Logos & branding and Store & footer — these two lines are yours to edit."
      >
        <div className="space-y-2">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground" htmlFor="eh-header">Header line (under the logo, optional)</label>
            <Input id="eh-header" maxLength={200} placeholder="e.g. Your 3D printing partner" value={layout.header} onChange={(e) => setLayout({ ...layout, header: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground" htmlFor="eh-footer">Footer text (above the contact line, optional)</label>
            <Textarea id="eh-footer" rows={3} maxLength={500} className="font-mono text-xs" placeholder="e.g. Orders ship within 3–5 days. Need help? Just reply to this email." value={layout.footer} onChange={(e) => setLayout({ ...layout, footer: e.target.value })} />
            <p className="text-xs text-muted-foreground">The shop name, its contact details and a line explaining why the email was sent are added automatically below your text.</p>
          </div>
        </div>
      </Panel>

      {EMAIL_TEMPLATES.map((def) => (
        <TemplatePanel
          key={def.id}
          def={def}
          edit={templates[def.id]}
          layout={layout}
          busy={busy}
          pending={pending}
          onEdit={(patch) => upd(def.id, patch)}
          onTest={() => sendTest(def.id)}
          onRestore={() => restoreOne(def.id)}
        />
      ))}

      <p className="text-xs text-muted-foreground">
        Emails are designed and sent as HTML with a plain-text fallback, when the SMTP settings are filled in; with no SMTP they print in the server console. Unfilled {"{{variables}}"} are removed before sending, and wording the shop never uses (tax wording and the like) is refused on save. The templates live in the &quot;emails&quot; document of site content.
      </p>
    </div>
  );
}

// one template: "Edit" changes the wording; "How customers see it" renders the designed email (brand header, the body
// with the example values, the footer) so the tab is exactly the reading view.
function TemplatePanel({ def, edit, layout, busy, pending, onEdit, onTest, onRestore }: {
  def: (typeof EMAIL_TEMPLATES)[number];
  edit: Edit;
  layout: LayoutEdit;
  busy: string | null;
  pending: boolean;
  onEdit: (patch: Partial<Edit>) => void;
  onTest: () => void;
  onRestore: () => void;
}) {
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const preview = renderEmailHtml({
    body: renderTemplate({ subject: "", body: edit.body }, sampleVars(def)).body,
    layout,
    shopName: "Darl Creates",
    contactLine: "darljedmatundan@gmail.com · Philippines",
    // in the browser the relative paths work; in the sent email they are resolved against the public origin
    logoUrl: "/brand/logo-horizontal.png",
    cta: def.cta ? { label: def.cta.label, url: def.cta.path } : null,
    vars: sampleVars(def),
  });
  const dirty = edit.subject !== def.defaultSubject || edit.body !== def.defaultBody;

  const tabs = (
    <div className="flex w-fit gap-1 rounded-lg border bg-muted/40 p-1" role="tablist" aria-label={`${def.label}: edit or preview`}>
      <button type="button" role="tab" aria-selected={tab === "edit"} onClick={() => setTab("edit")} className={cn("rounded-md px-3 py-1 text-sm font-medium", tab === "edit" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground")}>
        Edit
      </button>
      <button type="button" role="tab" aria-selected={tab === "preview"} onClick={() => setTab("preview")} className={cn("rounded-md px-3 py-1 text-sm font-medium", tab === "preview" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground")}>
        How customers see it
      </button>
    </div>
  );

  return (
    <Panel
      title={def.label}
      description={`${def.sent}${dirty ? " — edited from the built-in wording" : " — the shop's built-in wording"}`}
      actions={
        <div className="flex gap-1.5">
          <Button type="button" size="sm" variant="outline" disabled={pending} onClick={onTest} title="Email the example below to your own address">
            {busy === `test:${def.id}` ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : <Send className="size-3.5" aria-hidden />}
            Test send
          </Button>
          <Button type="button" size="sm" variant="ghost" disabled={pending || !dirty} onClick={onRestore} title="Back to the shop's built-in wording">
            <RotateCcw className="size-3.5" aria-hidden />
            Restore
          </Button>
        </div>
      }
    >
      {tabs}
      {tab === "edit" ? (
        <div className="mt-3 space-y-2">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground" htmlFor={`s-${def.id}`}>Subject</label>
            <Input id={`s-${def.id}`} maxLength={200} value={edit.subject} onChange={(e) => onEdit({ subject: e.target.value })} />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-semibold text-muted-foreground" htmlFor={`b-${def.id}`}>Body</label>
            <Textarea id={`b-${def.id}`} rows={7} maxLength={4000} className="font-mono text-xs" value={edit.body} onChange={(e) => onEdit({ body: e.target.value })} />
            <p className="text-xs text-muted-foreground">Variables — click to add to the end of the body:</p>
            <div className="flex flex-wrap gap-1">
              {def.vars.map((v) => (
                <button
                  key={v.name}
                  type="button"
                  className="rounded-full border bg-muted/40 px-2 py-0.5 font-mono text-[11px] hover:bg-muted"
                  title={`Sample: ${v.sample}`}
                  onClick={() => onEdit({ body: `${edit.body}{{${v.name}}}` })}
                >
                  {`{{${v.name}}}`}
                </button>
              ))}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">Tip: switch to &quot;How customers see it&quot; to read the email the way it arrives.</p>
        </div>
      ) : (
        <div className="mt-3" role="tabpanel" aria-label={`${def.label} as the customer receives it`}>
          <p className="mb-2 text-xs text-muted-foreground">With the example values filled in — what customers actually receive replaces them with their own details, including the shop&apos;s real contact line.</p>
          <div className="rounded-lg" dangerouslySetInnerHTML={{ __html: preview }} />
        </div>
      )}
    </Panel>
  );
}
