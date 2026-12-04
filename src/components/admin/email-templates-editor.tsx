"use client";

/**
 * Admin → Email templates: the owner's wording for every email the shop sends. Each template is one editable panel —
 * subject and body, its {{variables}} as click-to-insert chips, a preview with sample values, a per-template restore
 * and a "send me a test". One Save writes the whole set; the rules (variables exist, no banned wording) are checked
 * again on the server (lib/email-templates.ts) and an unfilled or forbidden template never reaches a customer.
 */

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, RotateCcw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "@/components/shell/ui";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/components/confirm-provider";
import { EMAIL_TEMPLATES, renderTemplate, sampleVars, templateById, type TemplateId } from "@/lib/email-templates";
import { resetEmailTemplateAction, resetEmailTemplatesAction, saveEmailTemplatesAction, sendTemplateTestAction } from "@/app/(admin)/admin/emails/actions";

export function EmailTemplatesEditor({ initial, meta }: {
  initial: { templates: Record<TemplateId, { subject: string; body: string }> };
  meta: { updatedAt: Date | null; updatedByName: string | null } | null;
}) {
  const router = useRouter();
  const [d, setD] = useState(initial.templates);
  const [busy, setBusy] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const confirm = useConfirm();

  const upd = (id: TemplateId, patch: Partial<{ subject: string; body: string }>) => setD((p) => ({ ...p, [id]: { ...p[id], ...patch } }));

  function save() {
    setBusy("save");
    start(async () => {
      const r = await saveEmailTemplatesAction({ templates: d });
      setBusy(null);
      if (!r.ok) { toast.error(r.error); return; }
      toast.success("Email templates saved");
      router.refresh();
    });
  }

  async function restoreOne(id: TemplateId) {
    const def = templateById(id);
    if (!(await confirm({ title: `Restore "${def.label}" to the shop's wording?`, description: "Your edits to this one email are lost.", confirmLabel: "Restore", destructive: true }))) return;
    setBusy(id);
    start(async () => {
      const r = await resetEmailTemplateAction({ id });
      setBusy(null);
      if (!r.ok) { toast.error(r.error); return; }
      setD((p) => ({ ...p, [id]: { subject: def.defaultSubject, body: def.defaultBody } }));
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
    if (!(await confirm({ title: "Restore every email to the built-in wording?", description: "All four templates go back to the shop's default wording.", confirmLabel: "Restore", destructive: true }))) return;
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
          {busy === "save" ? <Loader2 className="mr-2 size-4 animate-spin" aria-hidden /> : null}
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

      {EMAIL_TEMPLATES.map((def) => (
        <TemplatePanel
          key={def.id}
          def={def}
          edit={d[def.id]}
          busy={busy}
          pending={pending}
          onEdit={(patch) => upd(def.id, patch)}
          onTest={() => sendTest(def.id)}
          onRestore={() => restoreOne(def.id)}
        />
      ))}

      <p className="text-xs text-muted-foreground">
        Emails go out as plain text when the SMTP settings are filled in, and print in the server console when they are not. Unfilled {"{{variables}}"} are removed before sending, and wording the shop never uses (tax wording and the like) is refused on save. The templates are stored in the &quot;emails&quot; document of site content.
      </p>
    </div>
  );
}

// one template: "Edit" changes the wording, "How customers see it" renders it as the plain-text email they would get
// (with the example values filled in), so the tab is exactly the reading view.
function TemplatePanel({ def, edit, busy, pending, onEdit, onTest, onRestore }: {
  def: (typeof EMAIL_TEMPLATES)[number];
  edit: { subject: string; body: string };
  busy: string | null;
  pending: boolean;
  onEdit: (patch: Partial<{ subject: string; body: string }>) => void;
  onTest: () => void;
  onRestore: () => void;
}) {
  const [tab, setTab] = useState<"edit" | "preview">("edit");
  const preview = renderTemplate(edit, sampleVars(def));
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
          <p className="mb-1.5 text-xs text-muted-foreground">
            With the example values filled in — {def.vars.map((v) => `${v.sample}`).join(", ")} are the samples. What customers actually receive replaces them with their own details.
          </p>
          <div className="overflow-hidden rounded-lg border">
            <div className="space-y-1 border-b bg-muted/40 px-3 py-2 text-xs">
              <p><span className="font-semibold">From:</span> Darl Creates &lt;no-reply&gt;</p>
              <p><span className="font-semibold">To:</span> the customer&apos;s sign-in email</p>
              <p><span className="font-semibold">Subject:</span> <span className="font-medium">{preview.subject}</span></p>
            </div>
            <div className="whitespace-pre-wrap bg-background px-3 py-3 text-sm leading-relaxed">{preview.body}</div>
          </div>
        </div>
      )}
    </Panel>
  );
}
