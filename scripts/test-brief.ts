/**
 * The studio's brief flow (pure parts): the brief schema, the structured first message it becomes, the system-prompt
 * lines for a brief draft, the mockup plan (cover first with the name overlay), the chat prompt dispatch (cover asks
 * for the name text; the others keep the real product unchanged), and that older drafts without a brief still load.
 * No database. Run: npx tsx scripts/test-brief.ts
 */
import { config } from "dotenv";
config({ path: ".env.local" });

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

  if (failures) { console.error(`${failures} failed`); process.exit(1); }
  console.log("all passed");
  process.exit(0);
})();
