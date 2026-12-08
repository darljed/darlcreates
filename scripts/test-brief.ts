/**
 * The studio's brief flow (pure parts): the brief schema, the structured first message it becomes, the system-prompt
 * lines for a brief draft, the mockup plan (cover first with the name overlay), the chat prompt dispatch (cover asks
 * for the name text; the others keep the real product unchanged), and that older drafts without a brief still load.
 * No database. Run: npx tsx scripts/test-brief.ts
 */
import { config } from "dotenv";
config({ path: ".env.local" });
import type { DraftPayload } from "../src/lib/ai/draft-types";
import type { ReviewCtx } from "../src/lib/ai/next-steps";

let failures = 0;
const assert = (n: string, c: boolean, extra = "") => { if (!c) { failures++; console.error(`  ✗ ${n} ${extra}`); } else console.log(`  ✓ ${n}`); };

(async () => {
  const b = await import("../src/lib/ai/brief");
  const t = await import("../src/lib/ai/product-copy");
  const d = await import("../src/lib/ai/draft-types");

  console.log("the brief");
  assert("the brief needs a name, a description and nothing else", !b.briefSchema.safeParse({ name: "x", description: "y" }).success && b.briefSchema.safeParse({ name: "Pickleball Clicker", description: "A fidget clicker paddle." }).success);
  assert("category is optional and cleaned", b.briefSchema.parse({ name: "A keychain", description: "A small printed keychain." }).category === "");
  const msg = b.briefMessage({ name: "Pickleball Clicker", description: "A fidget clicker paddle.", category: "fidget" }, 3);
  assert("the first chat turn carries the structured brief and the photo count", msg.includes("Name: Pickleball Clicker") && msg.includes("What it is:") && msg.includes("Category: fidget") && msg.includes("(attached 3 photos of the real print)"), msg);
  assert("no category line when none given", !b.briefMessage({ name: "A", description: "abcdefghij", category: "" }, 1).includes("Category:"));
  assert("the brief-mode system lines forbid mockups in the listing pass and order the full listing", b.BRIEF_SYSTEM.includes("Do NOT call make_mockup") && b.BRIEF_SYSTEM.includes("propose_listing once"));
  assert("the plan is cover, studio, lifestyle in that order", b.BRIEF_MOCKUP_PLAN.map((p) => p.scene).join() === "cover,studio,lifestyle");

  console.log("the scenes and prompts");
  assert("cover is a real mockup scene now", (d.IMAGE_SCENES as readonly string[]).includes("cover"));
  const cover = t.chatImagePrompt("cover", "Pickleball Clicker", "warm light");
  assert("a cover asks for the product's name as readable text and carries the owner's direction", cover.includes('"Pickleball Clicker"') && cover.includes("Overlay") && cover.includes("warm light"), cover.slice(0, 80));
  assert("a cover does not carry the no-text guard (the other scenes do)", !cover.includes("Do not add text") && t.chatImagePrompt("hero", "X", "").includes("Do not add text"));
  assert("hero, lifestyle, detail and custom keep their own prompts", t.chatImagePrompt("hero", "X", "dir").includes("seamless light backdrop") && t.chatImagePrompt("lifestyle", "X", "").includes("realistic lifestyle") && t.chatImagePrompt("detail", "X", "").includes("macro close-up") && t.chatImagePrompt("custom", "X", "on a shelf").includes("on a shelf"));

  console.log("older drafts");
  const old = d.draftSchema.safeParse({ photoKeys: ["photos/a.png"], chat: [], images: [], costUsd: 0 });
  assert("a draft saved before the brief existed still loads, with no brief", old.success && old.data.brief === null && old.data.chat.length === 0, JSON.stringify(old.success));
  const withBrief = d.draftSchema.parse({ brief: { name: "N", description: "D" } });
  assert("a brief round-trips through the draft payload and defaults its category", withBrief.brief?.name === "N" && withBrief.brief?.category === "");

  console.log("next steps");
  const ns = await import("../src/lib/ai/next-steps");
  const blank: DraftPayload = d.draftSchema.parse({});
  const linked: ReviewCtx = { linked: true, stlKey: false, presets: 0, options: 0, status: "draft" };
  const fresh: ReviewCtx = { linked: false, stlKey: false, presets: 0, options: 0, status: "" };
  const det = ns.deterministicSteps(blank, fresh);
  assert("a blank brief asks for a photo and the 3D file, upload-only (no chat button)", det.length === 2 && det[0].title.includes("photo") && det[1].title.includes("3MF") && det.every((x) => x.chat === ""));
  const listed = d.draftSchema.parse({ photoKeys: ["photos/a.png"], modelKey: "models/a.3mf", copy: { name: "Name", tagline: "", description: "x".repeat(30), highlights: ["aa", "bb"], tags: [], category: "cat", seoTitle: "", metaDescription: "" }, images: [{ key: "photos/ai-1.png", scene: "cover" as const, extra: "", model: "m" }] });
  const det2 = ns.deterministicSteps(listed, fresh);
  assert("with a listing: price first (chat-able), then SEO, then more highlights", det2[0].title === "Set a price" && det2[0].chat.length > 0 && det2.some((x) => x.title.includes("SEO")) && det2.some((x) => x.title.includes("highlights")), JSON.stringify(det2.map((x) => x.title)));
  const det3 = ns.deterministicSteps(listed, linked);
  assert("a linked draft points at designs and placing its pictures (blocking steps first)", det3.some((x) => x.title.includes("designs")) && det3.some((x) => x.title.includes("pictures")) && !det3.some((x) => x.title.includes("photo of the real")) && !det3.some((x) => x.title.includes("3D file")), JSON.stringify(det3.map((x) => x.title)));
  assert("at most three steps", ns.deterministicSteps(listed, linked).length <= 3 && ns.deterministicSteps(blank, fresh).length <= 3);
  assert("the reviewer's summary is factual and compact", ns.reviewSummary(listed, linked).includes("Listing proposed") && ns.reviewSummary(listed, linked).includes("mockups: 1 (cover)") && !ns.reviewSummary(blank, fresh).includes("Listing proposed"));
  assert("the AI reviewer is held to the shop's wording rules", ns.REVIEW_SYSTEM.includes("never mention taxes") && ns.suggestionsSchema.safeParse({ suggestions: [{ title: "a", detail: "b" }] }).success);

  if (failures) { console.error(`${failures} failed`); process.exit(1); }
  console.log("all passed");
  process.exit(0);
})();
