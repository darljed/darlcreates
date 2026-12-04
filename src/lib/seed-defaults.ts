/**
 * Seed the shop's defaults so a fresh or cleaned database is usable immediately (at every server boot, see
 * src/instrumentation.ts): the colour inventory (the shop's default palette) and the two designer services
 * (the clicker and the name keychain). Everything is idempotent: one cheap existence check each, a write only when
 * something is missing. Never deletes anything.
 */
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { productOptions, products } from "@/db/schema";
import { DEFAULT_INVENTORY } from "./colour-inventory-schema";
import { loadColourInventory, saveColourInventory } from "./site-content-store";
import { DEFAULT_CLICKER_CONFIG } from "./clicker/spec";
import { DEFAULT_KEYCHAIN_CONFIG } from "./keychain/spec";

export type SeededDefaults = { colours: boolean; clicker: boolean; keychain: boolean };

async function seedService(o: {
  slug: string; name: string; description: string; category: string; basePriceCents: number;
  label: "Your clicker" | "Your keychain"; designer: "clicker" | "keychain"; config: object;
}): Promise<boolean> {
  const existing = await db.select({ id: productOptions.id }).from(productOptions).where(sql`${productOptions.constraints} ? ${o.designer}`).limit(1);
  if (existing.length) return false;
  const [p] = await db.insert(products).values({
    slug: o.slug, name: o.name, description: o.description, category: o.category, basePriceCents: o.basePriceCents, status: "published", isService: true,
  }).returning({ id: products.id });
  await db.insert(productOptions).values({
    productId: p.id, type: "text", label: o.label, required: true, priceDeltaCents: 0, constraints: { maxLen: 20, [o.designer]: o.config }, sort: 0,
  });
  return true;
}

export async function seedShopDefaults(): Promise<SeededDefaults> {
  const seeded: SeededDefaults = { colours: false, clicker: false, keychain: false };

  if ((await loadColourInventory()) === null) {
    await saveColourInventory(DEFAULT_INVENTORY, null);
    seeded.colours = true;
  }

  seeded.clicker = await seedService({
    slug: "custom-clicker",
    name: "Custom Clicker",
    description: "A fidget clicker built around a real MX keyboard switch: pick a cap shape, your picture or text, colours and size. The print file is built from what you designed.",
    category: "fidget",
    basePriceCents: 14900,
    label: "Your clicker",
    designer: "clicker",
    config: DEFAULT_CLICKER_CONFIG,
  });

  seeded.keychain = await seedService({
    slug: "custom-name-keychain",
    name: "Custom Name Keychain",
    description: "A 3D-printed name keychain made to order. Pick the style, font, icon, colours and thickness.",
    category: "keychains",
    basePriceCents: 12900,
    label: "Your keychain",
    designer: "keychain",
    config: DEFAULT_KEYCHAIN_CONFIG,
  });

  return seeded;
}
