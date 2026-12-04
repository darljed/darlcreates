import { and, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { siteContent, users } from "@/db/schema";
import { colourInventorySchema, parseInventory, type ColourInventory } from "./colour-inventory-schema";
import { brandingSchema, DEFAULT_BRANDING, parseBranding, type Branding } from "./branding-schema";
import {
  DEFAULT_HOME,
  DEFAULT_SITE_INFO,
  homeContentSchema,
  legalDocSchema,
  parseHomeContent,
  parseLegal,
  parseSiteInfo,
  siteInfoSchema,
  type HomeContent,
  type LegalDoc,
  type LegalSlug,
  type SiteInfo,
} from "./site-content-schema";
import { parseShippingConfig, shippingConfigSchema, type ShippingConfig } from "./shipping";
import { buildEmailTemplatesDoc, parseEmailTemplates, type EmailTemplatesDoc } from "./email-templates";
import { z } from "zod";

/**
 * Framework-free DB access for owner-edited site content (usable from scripts and tests).
 * One row per document in `site_content`: "home" (landing page), "site" (store info + footer),
 * "legal:privacy", "legal:terms". Every read re-validates and falls back to the built-in default.
 */
export const HOME_KEY = "home";
export const SITE_KEY = "site";
export const BRAND_KEY = "brand";
export const COLOURS_KEY = "colours";
export const SHIPPING_KEY = "shipping";
export const legalKey = (slug: LegalSlug) => `legal:${slug}`;

async function loadRaw(key: string): Promise<unknown> {
  const [row] = await db.select({ data: siteContent.data }).from(siteContent).where(eq(siteContent.key, key)).limit(1);
  return row?.data;
}

async function upsert(key: string, data: unknown, userId: string | null) {
  await db
    .insert(siteContent)
    .values({ key, data, updatedBy: userId })
    .onConflictDoUpdate({ target: siteContent.key, set: { data, updatedAt: new Date(), updatedBy: userId } });
}

export async function resetContent(key: string): Promise<void> {
  await db.delete(siteContent).where(eq(siteContent.key, key));
}

// ---- landing page ----
export async function loadHomeContent(key = HOME_KEY): Promise<HomeContent> {
  const raw = await loadRaw(key);
  return raw === undefined ? DEFAULT_HOME : parseHomeContent(raw);
}

/** Validate and upsert. Throws on invalid input (callers should have parsed already). */
export async function saveHomeContent(input: unknown, userId: string | null, key = HOME_KEY): Promise<HomeContent> {
  const data = homeContentSchema.parse(input);
  await upsert(key, data, userId);
  return data;
}

export const resetHomeContent = (key = HOME_KEY) => resetContent(key);

// ---- store info + footer ----
export async function loadSiteInfo(key = SITE_KEY): Promise<SiteInfo> {
  const raw = await loadRaw(key);
  return raw === undefined ? DEFAULT_SITE_INFO : parseSiteInfo(raw);
}

export async function saveSiteInfo(input: unknown, userId: string | null, key = SITE_KEY): Promise<SiteInfo> {
  const data = siteInfoSchema.parse(input);
  await upsert(key, data, userId);
  return data;
}

// ---- legal pages ----
/** What the editor sends. The version is decided here, never by the browser. */
export const legalEditSchema = legalDocSchema.omit({ version: true });
export type LegalEdit = z.infer<typeof legalEditSchema>;

export async function loadLegal(slug: LegalSlug, key = legalKey(slug)): Promise<LegalDoc> {
  const raw = await loadRaw(key);
  return raw === undefined ? parseLegal(slug, undefined) : parseLegal(slug, raw);
}

/**
 * Save a legal page. The version only changes when `askAgain` is true (a fresh timestamp), so a typo fix
 * doesn't force every customer through /consent again. The version only matters for the privacy policy.
 */
export async function saveLegal(
  slug: LegalSlug,
  input: unknown,
  userId: string | null,
  askAgain = false,
  key = legalKey(slug),
): Promise<LegalDoc> {
  const edit = legalEditSchema.parse(input);
  const current = await loadLegal(slug, key);
  const data: LegalDoc = { ...edit, version: askAgain ? new Date().toISOString() : current.version };
  await upsert(key, data, userId);
  return data;
}

// ---- email templates ----
export const EMAILS_KEY = "emails";

export async function loadEmailTemplates(key = EMAILS_KEY): Promise<EmailTemplatesDoc> {
  const raw = await loadRaw(key);
  return raw === undefined ? parseEmailTemplates(undefined) : parseEmailTemplates(raw);
}

/** Validate (variables, banned wording) and upsert. Throws on invalid input — the action turns that into an error. */
export async function saveEmailTemplates(input: unknown, userId: string | null, key = EMAILS_KEY): Promise<EmailTemplatesDoc> {
  const data = buildEmailTemplatesDoc(input);
  await upsert(key, data, userId);
  return data;
}

export const resetEmailTemplates = (key = EMAILS_KEY) => resetContent(key);

// ---- editor metadata ----
export type DocMeta = { updatedAt: Date; updatedByName: string | null } | null;

/** When a document was last saved and by whom (null if it was never saved, i.e. still the default). */
export async function loadMeta(key: string): Promise<DocMeta> {
  const [row] = await db
    .select({ updatedAt: siteContent.updatedAt, name: users.name })
    .from(siteContent)
    .leftJoin(users, eq(siteContent.updatedBy, users.id))
    .where(eq(siteContent.key, key))
    .limit(1);
  return row ? { updatedAt: row.updatedAt, updatedByName: row.name ?? null } : null;
}

/** How many active customers have accepted `version` of the privacy policy. */
export async function privacyAcceptance(version: string): Promise<{ accepted: number; total: number }> {
  const [row] = await db
    .select({
      total: sql<number>`count(*)::int`,
      accepted: sql<number>`count(*) filter (where ${users.consentVersion} = ${version} and ${users.consentAt} is not null)::int`,
    })
    .from(users)
    .where(and(eq(users.role, "customer"), isNull(users.deletedAt)));
  return { accepted: row?.accepted ?? 0, total: row?.total ?? 0 };
}

// ---- logos / branding ----
export async function loadBranding(key = BRAND_KEY): Promise<Branding> {
  const raw = await loadRaw(key);
  return raw === undefined ? DEFAULT_BRANDING : parseBranding(raw);
}

export async function saveBranding(input: unknown, userId: string | null, key = BRAND_KEY): Promise<Branding> {
  const data = brandingSchema.parse(input);
  await upsert(key, data, userId);
  return data;
}

// ---- colour inventory ----
/** The saved colour inventory, or null when the owner has not saved one (or it is damaged): then nothing is filtered. */
export async function loadColourInventory(key = COLOURS_KEY): Promise<ColourInventory | null> {
  const raw = await loadRaw(key);
  const inv = parseInventory(raw);
  if (raw !== undefined && !inv) console.error("The colour inventory is damaged, so every colour is allowed until it is saved again (Admin > Colours).");
  return inv;
}

export async function saveColourInventory(input: unknown, userId: string | null, key = COLOURS_KEY): Promise<ColourInventory> {
  const data = colourInventorySchema.parse(input);
  await upsert(key, data, userId);
  return data;
}

// ---- shipping rates ----
/** The shipping rate table (the built-in defaults until the owner saves one; a damaged document also falls back to them). */
export async function loadShippingConfig(key = SHIPPING_KEY): Promise<ShippingConfig> {
  return parseShippingConfig(await loadRaw(key));
}

export async function saveShippingConfig(input: unknown, userId: string | null, key = SHIPPING_KEY): Promise<ShippingConfig> {
  const data = shippingConfigSchema.parse(input);
  await upsert(key, data, userId);
  return data;
}
