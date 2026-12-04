/**
 * Boot-time seeding. `register()` runs once when a Next.js server instance starts, so a fresh or cleaned database
 * always ends up with the shop's defaults in place before first use (src/lib/seed-defaults.ts): the colour
 * inventory and the two designer services. Idempent and cheap when everything is already present; a failure is
 * logged and never blocks the server from starting.
 */
export async function register() {
  try {
    const { seedShopDefaults } = await import("./lib/seed-defaults");
    const seeded = await seedShopDefaults();
    if (seeded.colours || seeded.clicker || seeded.keychain) {
      console.log("[seed] seeded shop defaults:", JSON.stringify(seeded));
    }
  } catch (e) {
    console.error("[seed] startup seeding failed (the server continues without it):", e);
  }
}
