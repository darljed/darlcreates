"use client";
/* eslint-disable @next/next/no-img-element */

/**
 * Product studio → the entrypoint (a new product starts here, not in a blank chat): name, a short description, photos of
 * the real print and an optional category. "Build the marketing package" hands the brief to the studio, which then
 * writes the listing and makes the three mockups step by step (cover, studio, lifestyle) while the owner watches.
 */

import { useRef, useState } from "react";
import { Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Panel } from "@/components/shell/ui";
import { selectClass } from "@/components/workshop/estimator-helpers";
import { cn } from "@/lib/utils";
import { MAX_PHOTOS_PER_DRAFT } from "@/lib/ai/draft-types";
import { BRIEF_MOCKUP_PLAN } from "@/lib/ai/brief";
import type { ModelInfo } from "@/lib/ai/providers";

const shortModel = (id: string) => id.split("/").pop() ?? id;

export function BriefForm({ imageModels, defaultImageModel, ready, onStart }: {
  imageModels: ModelInfo[];
  defaultImageModel: string;
  ready: { copy: boolean; imagesKey: boolean };
  onStart: (b: { name: string; description: string; category: string; imageModel: string; photoFiles: File[] }) => void;
}) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [imageModel, setImageModel] = useState(defaultImageModel);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const photoInput = useRef<HTMLInputElement>(null);
  const valid = name.trim().length >= 2 && description.trim().length >= 10 && photoFiles.length >= 1;

  function pick(files: FileList | null) {
    if (!files?.length) return;
    const room = MAX_PHOTOS_PER_DRAFT - photoFiles.length;
    const taken = [...files].slice(0, Math.max(0, room));
    setPhotoFiles((p) => [...p, ...taken]);
    setPreviews((p) => [...p, ...taken.map((f) => URL.createObjectURL(f))]);
  }

  const drop = (i: number) => {
    setPhotoFiles((p) => p.filter((_, k) => k !== i));
    setPreviews((p) => p.filter((_, k) => k !== i));
  };

  const blocked = !ready.copy || !ready.imagesKey;

  return (
    <Panel
      title="Start a new product"
      description="Three fields is all the studio needs — it asks for more only if something is missing."
    >
      <div className="grid gap-3">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="bf-name">Product name</Label>
            <Input id="bf-name" maxLength={120} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pickleball Fidget Clicker Keychain" />
          </div>
          <div className="space-y-1">
            <Label htmlFor="bf-cat">Category <span className="font-normal text-muted-foreground">(optional — the AI can tell)</span></Label>
            <Input id="bf-cat" maxLength={40} value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. fidget" />
          </div>
        </div>
        <div className="space-y-1">
          <Label htmlFor="bf-desc">What is it? <span className="font-normal text-muted-foreground">— a short description in your own words</span></Label>
          <Textarea id="bf-desc" rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What it is, what it does, who it is for. The listing is built from this." />
        </div>
        <div className="space-y-1">
          <Label htmlFor="bf-photos">Photos of the real print <span className="font-normal text-muted-foreground">(1–{MAX_PHOTOS_PER_DRAFT} — the studio needs at least one real photo to work from)</span></Label>
          <button
            type="button"
            onClick={() => photoInput.current?.click()}
            className="flex w-full flex-col items-center gap-1 rounded-lg border border-dashed border-muted-foreground/30 bg-muted/20 px-4 py-5 text-center hover:border-primary/50"
          >
            <Upload className="size-5 text-primary" aria-hidden />
            <span className="text-sm font-semibold">Drop photos here, or click to choose</span>
            <span className="text-xs text-muted-foreground">JPEG / PNG / WebP, up to 5 MB each</span>
          </button>
          <input ref={photoInput} id="bf-photos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { pick(e.target.files); e.target.value = ""; }} />
          {previews.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1">
              {previews.map((src, i) => (
                <div key={src} className="group relative">
                  <img src={src} alt={`Photo ${i + 1}`} className="size-14 rounded-lg border object-cover" />
                  <button type="button" aria-label={`Remove photo ${i + 1}`} onClick={() => drop(i)} className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full border bg-background text-muted-foreground hover:text-destructive">
                    <X className="size-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {photoFiles.length >= MAX_PHOTOS_PER_DRAFT && <p className="text-xs text-amber-700">A brief can hold {MAX_PHOTOS_PER_DRAFT} photos. Remove one to add another.</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <Label htmlFor="bf-model" className="text-xs text-muted-foreground">Image model</Label>
            <select id="bf-model" className={cn(selectClass, "h-9 w-56")} value={imageModel} onChange={(e) => setImageModel(e.target.value)}>
              {!imageModels.some((m) => m.id === imageModel) && <option value={imageModel}>{shortModel(imageModel)}</option>}
              {imageModels.filter((m) => m.vision).map((m) => <option key={m.id} value={m.id}>{m.name}{m.id === defaultImageModel ? " (default)" : ""}{m.note ? ` · ${m.note}` : ""}</option>)}
            </select>
            <span className="text-xs text-muted-foreground">Est. AI spend for a full package: <b>~$0.05–0.15</b> ({BRIEF_MOCKUP_PLAN.length} pictures + the writing)</span>
          </div>
          <Button disabled={!valid || blocked} onClick={() => onStart({ name: name.trim(), description: description.trim(), category: category.trim(), imageModel, photoFiles })}>
            Build the marketing package →
          </Button>
        </div>
        {!ready.imagesKey && <p className="text-xs text-amber-700">Mockups need an OpenRouter key in AI settings first.</p>}
        {!ready.copy && <p className="text-xs text-amber-700">Choose a writing model in AI settings first.</p>}
      </div>
    </Panel>
  );
}
