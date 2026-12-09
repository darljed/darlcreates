/**
 * The studio's brief flow: the entry form's data shape, the structured first chat turn it becomes, and the system-prompt
 * lines that steer the first pass. Pure — the admin form imports it, the server builds from it, tests run it directly.
 * The pass itself is orchestrated in steps by the browser: one listing turn, then one mockup per step
 * (cover / studio / lifestyle), so the owner sees progress instead of one silent wait.
 */
import { z } from "zod";

export const briefSchema = z.object({
  name: z.string().trim().min(2, "Give the product a name").max(120),
  description: z.string().trim().min(10, "Describe it in a sentence or two").max(1000),
  category: z.string().trim().max(40).default(""),
});
export type ProductBrief = z.infer<typeof briefSchema>;

/** The studio makes these three mockups from the brief, in this order (the cover carries the product's name). */
export const BRIEF_MOCKUP_PLAN: { scene: "cover" | "studio" | "lifestyle"; label: string }[] = [
  { scene: "cover", label: "Cover (with the name)" },
  { scene: "studio", label: "Studio shot" },
  { scene: "lifestyle", label: "Lifestyle shot" },
];

/** The owner's first chat turn: the brief as structured text, so the whole conversation keeps the context. */
export function briefMessage(b: ProductBrief, photoCount: number): string {
  return [
    "New product brief:",
    `Name: ${b.name}`,
    `What it is: ${b.description}`,
    b.category ? `Category: ${b.category}` : "",
    `(attached ${photoCount} photo${photoCount === 1 ? "" : "s"} of the real print)`,
  ].filter(Boolean).join("\n");
}

/** Extra system-prompt lines for a brief draft: one strong listing pass now; the mockups are made step by step. */
export const BRIEF_SYSTEM = [
  "The owner started this product from a structured brief (their first message). Answer the brief completely in this one listing pass:",
  "call propose_listing once with a complete, marketing-ready listing — name, tagline, description (2 short paragraphs), highlights, tags, category, SEO — and a suggested price in the brief text or notes only if the description justifies one.",
  "Do NOT call make_mockup: the mockups (cover with the name overlay, studio, lifestyle) are generated in separate steps after your listing. Say in one short sentence what you wrote, and mention that the pictures are being made next.",
].join(" ");
