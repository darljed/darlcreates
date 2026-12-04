/**
 * Email templates: the registry (every built-in uses only its declared variables and none of the banned wording),
 * rendering ({{vars}} replaced, unknown tokens removed), the saved document (defaults fall through, overrides merge,
 * unknown variables or banned wording are refused), and the store round-trip (save, load, reset on the `emails`
 * document). Uses the database for the store part, never the network. Run: npx tsx scripts/test-email-templates.ts
 */
import { config } from "dotenv";
config({ path: ".env.local" });
import { eq } from "drizzle-orm";

let failures = 0;
const assert = (n: string, c: boolean, extra = "") => { if (!c) { failures++; console.error(`  ✗ ${n} ${extra}`); } else console.log(`  ✓ ${n}`); };

(async () => {
  const t = await import("../src/lib/email-templates");
  const store = await import("../src/lib/site-content-store");
  const { db } = await import("../src/db");
  const s = await import("../src/db/schema");

  console.log("registry");
  assert("five templates, welcome first (an account is made before any order)", t.EMAIL_TEMPLATES.map((x) => x.id).join() === "welcome,placed,payment_verified,payment_rejected,shipped" && t.EMAIL_TEMPLATES.length === 5);
  assert("only the welcome email carries a built-in link", t.EMAIL_TEMPLATES.filter((x) => x.cta).length === 1 && t.templateById("welcome").cta?.path === "/how-to-order");
  assert("the welcome email explains how to order", t.templateById("welcome").defaultBody.includes("GCash") && t.templateById("welcome").defaultBody.includes("reference"));
  for (const def of t.EMAIL_TEMPLATES) {
    const whole = `${def.defaultSubject}\n${def.defaultBody}`;
    assert(`"${def.label}" default has no banned wording`, t.bannedWordInEmail(whole) === null, t.bannedWordInEmail(whole) ?? "");
    const used = [...whole.matchAll(/\{\{\s*([a-z0-9_]+)\s*\}\}/g)].map((m) => m[1]);
    assert(`"${def.label}" uses only its declared variables, at least once`, used.every((v) => def.vars.some((k) => k.name === v)) && new Set(used).size > 0, JSON.stringify(used));
    assert(`"${def.label}" every variable has a sample`, def.vars.every((v) => v.sample.length > 0));
  }
  assert("banned wording is detected (the rule the shop never breaks)", t.bannedWordInEmail("This is a ta x receipt") === null && ["This mentions tax amounts", "we pay VAT today", "official receipt"].map((x) => t.bannedWordInEmail(x)).every(Boolean));

  console.log("rendering");
  const def = t.templateById("placed");
  const rendered = t.renderTemplate({ subject: def.defaultSubject, body: def.defaultBody }, t.sampleVars(def));
  assert("every variable is replaced with its sample", !rendered.subject.includes("{{") && !rendered.body.includes("{{") && rendered.body.includes(t.sampleVars(def).customer_name) && rendered.body.includes(t.sampleVars(def).order_number));
  assert("unknown tokens are removed so a typo never reaches the customer", t.renderTemplate({ subject: "A", body: "B {{nope}} C {{order_number}}" }, { order_number: "X-1" }).body === "B C X-1", t.renderTemplate({ subject: "A", body: "B {{nope}} C {{order_number}}" }, { order_number: "X-1" }).body);
  const multi = t.renderTemplate({ subject: "s", body: "a\n\n\n\nb\n c  " }, {});
  assert("blank runs collapse and no space sits before a line break", multi.body === "a\n\nb\n c", JSON.stringify(multi.body));
  const shippedDef = t.templateById("shipped");
  const shipped = t.renderTemplate({ subject: shippedDef.defaultSubject, body: shippedDef.defaultBody }, { customer_name: "Jo", order_number: "O-1", carrier: "LBC", tracking: "TR-9" });
  assert("the shipped email carries the carrier and tracking", shipped.subject.includes("O-1") && shipped.body.includes("LBC") && shipped.body.includes("TR-9"));

  console.log("the saved document");
  const defaults = t.parseEmailTemplates(undefined);
  assert("no document = the built-ins", defaults.templates.placed.body === t.templateById("placed").defaultBody);
  const over = t.parseEmailTemplates({ templates: { placed: { subject: "Thanks, {{customer_name}}!", body: "Your order {{order_number}} is in." } } });
  assert("an override merges over the defaults", over.templates.placed.subject.includes("{{customer_name}}") && over.templates.payment_verified.body === t.templateById("payment_verified").defaultBody);
  const badEntry = t.parseEmailTemplates({ templates: { shipped: { subject: "", body: "" } } });
  assert("an empty override falls back to the default on load", badEntry.templates.shipped.body === t.templateById("shipped").defaultBody);
  const unknown = t.parseEmailTemplates({ templates: { madeup: { subject: "a", body: "b" } } });
  assert("an unknown template id falls back everywhere", Object.keys(unknown.templates).length === 5 && unknown.templates.placed.subject === defaults.templates.placed.subject && unknown.templates.welcome.subject === defaults.templates.welcome.subject);
  const wordy = t.parseEmailTemplates({ templates: { placed: { subject: "VAT notice", body: "b" } } });
  assert("a banned word in a stored template falls back on load", wordy.templates.placed.subject === defaults.templates.placed.subject);

  const build = (input: unknown) => {
    try { t.buildEmailTemplatesDoc(input); return "ok"; } catch (e) { return e instanceof Error ? e.message : "threw"; }
  };
  assert("build accepts a normal working copy", build({ templates: { ...defaults.templates, shipped: { subject: "Shipped {{order_number}}", body: "Hi {{customer_name}}, your parcel {{carrier}} is out. {{tracking}}" } } }) === "ok");
  assert("build refuses a variable the template does not have", build({ templates: { ...defaults.templates, placed: { subject: "{{tracking}}", body: "b" } } }).includes("not one of its variables"), build({ templates: { ...defaults.templates, placed: { subject: "{{tracking}}", body: "b" } } }));
  assert("build refuses banned wording", build({ templates: { ...defaults.templates, shipped: { subject: "s", body: "Official receipt enclosed" } } }).includes("never says"));
  assert("build refuses an unknown template id", build({ templates: { ...defaults.templates, madeup: { subject: "a", body: "b" } } as unknown }).includes !== undefined && build({ templates: { madeup: { subject: "a", body: "b" } } as unknown }) !== "ok");

  console.log("the designed email");
  const html = t.renderEmailHtml({
    body: "<Hello> {{order_number}}\n\nthanks",
    layout: { header: "Your 3D printing partner", footer: "Reply anytime & thanks" },
    shopName: "Darl <B>",
    contactLine: "hi@darlcreates.ph",
    logoUrl: "https://x/brand/logo.png",
    vars: { order_number: "DC-1" },
  });
  assert("every dynamic string is HTML-escaped", !html.includes("<Hello>") && html.includes("&lt;Hello&gt;") && html.includes("Darl &lt;B&gt;") && html.includes("Reply anytime &amp;"));
  assert("the body variables are filled and no {{token}} survives", html.includes("DC-1") && !html.includes("{{"));
  assert("the design has the brand header, the header line and the footer block", html.includes("Your 3D printing partner") && html.includes("https://x/brand/logo.png") && html.includes("hi@darlcreates.ph") && html.includes("You are getting this because you ordered from"));
  const textOnly = t.renderEmailHtml({ body: "b", layout: t.DEFAULT_EMAIL_LAYOUT, shopName: "Darl Creates", contactLine: "e@x.ph", vars: {} });
  assert("no logo falls back to the shop name as text; an empty header line is left out", textOnly.includes("<img") === false && textOnly.includes("Darl Creates") && !textOnly.includes("margin:6px 0 0"));
  const withCta = t.renderEmailHtml({ body: "b", layout: t.DEFAULT_EMAIL_LAYOUT, shopName: "Darl Creates", contactLine: "e@x.ph", cta: { label: "How to order", url: "https://x.ph/how-to-order" }, vars: {} });
  assert("the built-in link renders as a labelled button once, and only when given", withCta.split("https://x.ph/how-to-order").length === 2 && withCta.includes("How to order"));
  assert("no cta means no button", !t.renderEmailHtml({ body: "b", layout: t.DEFAULT_EMAIL_LAYOUT, shopName: "S", contactLine: "e", vars: {} }).includes("<a href"));
  const layoutWordy = t.parseEmailTemplates({ templates: {}, layout: { header: "mention VAT here", footer: "" } });
  assert("a banned word in the stored header falls back on load", layoutWordy.layout.header === "");
  assert("build refuses banned wording in the header or footer", (() => {
    try { t.buildEmailTemplatesDoc({ templates: {}, layout: { header: "official receipt", footer: "" } }); return false; } catch (e) { return e instanceof Error && e.message.includes("header text"); }
  })());
  assert("build accepts layout text that is clean", (() => {
    try { t.buildEmailTemplatesDoc({ templates: {}, layout: { header: "Hi", footer: "ok" } }); return true; } catch { return false; }
  })());

  console.log("store round-trip");
  const [u] = await db.select({ id: s.users.id }).from(s.users).limit(1);
  const before = (await db.select().from(s.siteContent).where(eq(s.siteContent.key, "emails")))[0];
  try {
    const first = await store.loadEmailTemplates();
    assert("no row yet = the built-ins", first.templates.placed.subject === defaults.templates.placed.subject);
    await store.saveEmailTemplates({ templates: { placed: { subject: "Got it, {{customer_name}}!", body: defaults.templates.placed.body } } }, u?.id ?? null);
    const loaded = await store.loadEmailTemplates();
    assert("the save lands and the others keep their defaults", loaded.templates.placed.subject === "Got it, {{customer_name}}!" && loaded.templates.shipped.subject === defaults.templates.shipped.subject);
    await store.saveEmailTemplates({ templates: { placed: { subject: "Bad {{nonsense}} var", body: "b" } } }, u?.id ?? null).then(() => false, (e) => e instanceof Error && e.message.includes("not one of its variables"));
    const untouched = await store.loadEmailTemplates();
    assert("a refused save leaves the stored document untouched", untouched.templates.placed.subject === "Got it, {{customer_name}}!");
    await store.resetEmailTemplates();
    const after = await store.loadEmailTemplates();
    assert("reset returns to the built-ins", after.templates.placed.subject === defaults.templates.placed.subject);
    const meta = await store.loadMeta("emails");
    assert("the reset cleared the row, so the editor shows 'built-in wording'", meta === null);
  } finally {
    await db.delete(s.siteContent).where(eq(s.siteContent.key, "emails"));
    if (before) await db.insert(s.siteContent).values(before);
  }

  if (failures) { console.error(`${failures} failed`); process.exit(1); }
  console.log("all passed");
  process.exit(0);
})();
