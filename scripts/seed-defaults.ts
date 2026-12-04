/**
 * Seed the shop's defaults on demand (the same logic the server runs at boot, src/lib/seed-defaults.ts):
 * the colour inventory and the two designer services (clicker, name keychain). Idempotent. Then tells the
 * running app to drop its caches, unlike the boot-time seed (a fresh boot has no caches to drop).
 * Run: npx tsx scripts/seed-defaults.ts
 */
import { config } from "dotenv";
config({ path: ".env.local" });

async function main() {
  const { seedShopDefaults } = await import("../src/lib/seed-defaults");
  const r = await seedShopDefaults();
  console.log(r.colours || r.clicker || r.keychain ? `seeded: ${JSON.stringify(r)}` : "everything was already present");
  const { refreshStorefrontCache } = await import("./lib/revalidate");
  await refreshStorefrontCache(["custom-clicker", "custom-name-keychain"]);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
