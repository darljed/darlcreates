/**
 * The studio's proactive suggestions: what the review column's "Suggested next steps" shows. Pure — the deterministic
 * steps come from the draft's own state (instant, free), the AI review (a small JSON call in the studio action) may add
 * up to three of its own; both go through the same shape and the shop's wording rules.
 */
import { z } from "zod";
import type { DraftPayload } from "./draft-types";

export type Suggestion = { title: string; detail: string; chat: string };

/** What the reviewer knows about the product behind the draft (false/0/"" when there is no product yet). */
export type ReviewCtx = { linked: boolean; stlKey: boolean; presets: number; options: number; status: string };

export const suggestionsSchema = z.object({
  suggestions: z
    .array(z.object({
      title: z.string().trim().min(1).max(80),
      detail: z.string().trim().min(1).max(200),
      chat: z.string().trim().max(200).default(""),
    }))
    .max(3)
    .default([]),
});

/** The steps the draft's own state calls for, most blocking first, at most three. */
export function deterministicSteps(p: DraftPayload, ctx: ReviewCtx): Suggestion[] {
  const out: Suggestion[] = [];
  if (!p.photoKeys.length) out.push({ title: "Add a photo of the real print", detail: "Every mockup is redrawn from a real photo — the studio needs at least one.", chat: "" });
  if (!p.modelKey && !ctx.stlKey) {
    out.push(ctx.linked
      ? { title: "Attach the 3D file", detail: "The shop's 3D viewer and colour designs need it; attaching here re-detects its parts.", chat: "" }
      : { title: "Attach the 3MF or STL", detail: "Enables the 3D viewer, the size facts and colour designs after Create product.", chat: "" });
  }
  if (p.copy && !p.price.trim() && !ctx.linked) out.push({ title: "Set a price", detail: "The posting has no price yet — ask for a suggestion or type one in.", chat: "What should this sell for?" });
  if (p.copy && !p.copy.seoTitle) out.push({ title: "Write the SEO title and meta description", detail: "Search and answer engines use them; the listing is ready for it.", chat: "Write the SEO title and meta description for this listing" });
  if (ctx.linked && ctx.presets === 0) out.push({ title: "Suggest ready-made designs", detail: "No colour designs yet — presets are what customers can pick in one tap.", chat: "Suggest 3 ready-made colour designs for this product" });
  if (ctx.linked && p.images.length > 0 && p.attached.length === 0) out.push({ title: "Put pictures on the product", detail: "Tick the mockups you like in Pictures, then Apply to the product.", chat: "" });
  if (ctx.linked && ctx.status === "draft") out.push({ title: "Publish the product", detail: "Created but still unpublished — publish it once the posting looks right.", chat: "" });
  if (p.copy && p.copy.highlights.length < 3) out.push({ title: "Add more highlights", detail: "Three to five short bullets sell the print; the listing has fewer.", chat: "Add two more highlights to the listing" });
  return out.slice(0, 3);
}

/** The compact, factual state the AI reviewer works from — only what the shop knows, nothing invented. */
export function reviewSummary(p: DraftPayload, ctx: ReviewCtx): string {
  const scenes = p.images.map((i) => i.scene).join(", ") || "none";
  return [
    ctx.linked
      ? `Product exists (status: ${ctx.status}); ${ctx.presets} colour designs, ${ctx.options} customization options; 3D file on the product: ${ctx.stlKey ? "attached" : "none"}.`
      : "New product, not created yet.",
    p.copy
      ? `Listing proposed: name "${p.copy.name}"; tagline ${p.copy.tagline ? "set" : "missing"}; description ${p.copy.description.length} characters; ${p.copy.highlights.length} highlights; ${p.copy.tags.length} tags; category ${p.copy.category}; SEO title ${p.copy.seoTitle ? "set" : "missing"}; meta description ${p.copy.metaDescription ? "set" : "missing"}.`
      : "No listing proposed yet.",
    `Price: ${p.price.trim() ? p.price.trim() : "not set"}.`,
    `Pictures: ${p.photoKeys.length} real photo(s); mockups: ${p.images.length} (${scenes}).`,
    ctx.linked ? `Pictures placed on the product: ${p.attached.length}.` : "",
    `3D file in this chat: ${p.modelKey ? "attached" : "none"}.`,
  ].filter(Boolean).join("\n");
}

export const REVIEW_SYSTEM = [
  "You review a draft product posting for Darl Creates, a small Philippine shop that 3D-prints products to order, and propose the next best steps for its owner.",
  'Reply with ONE JSON object and nothing else: {"suggestions": [{"title": string, "detail": string, "chat": string}]} — up to 3 suggestions, most valuable first.',
  "title: at most 60 characters. detail: one sentence on why it matters now. chat: a short message the owner could send to make it happen; empty when it needs an upload or a button instead.",
  "Use only the state you are given; never invent facts about the product. Match the shop's wording rules: honest, plain, and never mention taxes, receipts or registration.",
].join("\n");
