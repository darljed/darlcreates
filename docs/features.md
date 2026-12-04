# Features

Status legend: ✅ done · 🚧 in progress · ⬜ planned

## Foundation ✅
- Next.js 16 + shadcn/ui (Vibrant Pop theme) + Tailwind v4
- Drizzle schema (20 tables) + migrations applied to live DB
- BetterAuth (Google OAuth) + RBAC guards (`requireUser`/`requireAdmin`)
- Money core (`lib/money.ts`, integer centavos) + pricing engine
- Multi-agent steering (Kiro `.kiro/steering`, `AGENTS.md`, `CLAUDE.md`)

## Storefront (customer) ✅
- Catalog listing with **search** and **category and tag filters** (instant, client-side) + product cards. Products carry up to 8 **tags** (set in the product editor; the Product studio fills them in); search also matches tags
- Product page gallery: a 3D tile plus clickable photos that swap the preview box
- Product detail with **interactive 3D STL viewer** (lazy, reduced-motion,
  fallback; auto-centers any model, orbit/pan/zoom, Reset view) + photo thumbnails
- **Customizer**: color swatches / size choices / text input / image (schema-
  driven), **live server-authoritative price**, color drives the 3D material
- Cart (add/update qty/remove) with immutable config + price snapshots
- Checkout: address picked from the official Philippine province / city / barangay lists, a shipping fee from the owner's zone x weight rate table (shown live, charged exactly), order placement (transactional). See [shipping.md](./shipping.md)
- **GCash manual payment**: instructions + reference submission (append-only)
- Order tracking: status timeline, shipment/tracking, order history
- Reviews: delivered-order-gated submit + star rating (moderated before shown)
- Privacy: consent step (versioned), **My account** (saved addresses, download my data, delete account), privacy policy (RA 10173)
- **Order Acknowledgment**: printable order confirmation per order (customer + admin)
- **Address book**: saved addresses at checkout, managed in My account
- **Customer area** (inset sidebar): orders table (Pay now / Track / Buy again), order page with progress bar, copy buttons for GCash number + amount, cancel an unpaid order, review prompt after delivery
- Cart badge in the header, "Go to cart" toast, checkout steps, and customizer choices kept across the sign-in redirect
- **Footer** on every storefront page: store details, contact info, links, social links, Privacy Policy and Terms and Conditions (`/privacy`, `/terms`), all editable by the owner (see Admin)
- Branded 404 pages in every area (storefront, customer area, admin), and a loading animation in the 3D viewer until the model has rendered
- Phone-friendly: admin and customer tables stack into labelled cards on small screens; checked for sideways overflow at 320 and 375 px
- Email notifications (order placed / payment verified / rejected / shipped),
  SMTP when configured, console in dev

- **Installable (PWA)**: manifest, icons, offline page and an "Install the app" link in the footer
- **Search and AI visibility**: per-page titles and descriptions, schema.org markup (organization, FAQ, product with price and rating, breadcrumbs), `sitemap.xml`, `robots.txt`, `/llms.txt`; private pages are not indexed
- Add to cart survives sign-in and the privacy-consent step: choices are kept and the item is added when the customer comes back

- **Quantity** has − and + buttons (no typing); the **font** is chosen from buttons that show the customer's name in each font; every page shows a **skeleton** while it loads; the cart and checkout read their data in one database round.
- **Several names per order** with their own colours and quantity; **per-part colours** for multi-colour models; **engraved names** (negative part, 3MF); areas painted in the slicer (an outline) get their own colour picker.
- **Name on the model (proof of concept)**: on products with a name slot, the customer's name is drawn on the 3D model as they type; names that cannot be printed are refused with a message ([details](./name-on-model.md))

- **Font choice for the name**: when the product offers several fonts, a Font picker redraws the name on the 3D model; the choice is kept in the order

- **Clicker designer** (`/clicker`): customers design a mechanical-switch clicker (a base and a key around a real MX switch) in 3D with an "Inside" view, or name keys with one switch per letter; a key that follows the artwork (outline) or a fixed shape, size, text, pictures, colours (within the printer's 4), flat or raised artwork, wall height, 1 to 6 Cherry MX switches placed by dragging, keyring tab; several per order; phone layout. See [clicker-designer.md](./clicker-designer.md)

## Admin (owner) ✅
- RBAC-gated inset-sidebar layout (compact, square tables), dashboard (verified revenue, 30-day chart,
  status counts, needs-attention, top products, recent orders)
- **Orders list**: customer and items columns, search (order no., name, email), status chips with counts, 25 per page; **Reviews** can be filtered (needs approval first); **Products** list shows a photo thumbnail
- **Users** (`/admin/users`): search and filter (active / blocked / admins / deleted) with order counts and spend. A user's page lets you fix their name, email and private note, edit or delete saved addresses, see where they are signed in and end any session, **block** them (reason kept private, sessions ended at once, sign-in refused), sign them out everywhere, ask them to re-accept the privacy policy, and delete the account. Every change is in an activity log. Sign-in is Google only, so "reset password" is: sign out everywhere (they sign in with Google again)
- **Landing page CMS** (`/admin/content`): announcement bar, hero (+ image), highlights, featured products, FAQ, CTA band
- **Store & footer** (`/admin/store`): store name, tagline, about, email, phone (tap to call), address, hours, explore links, social links, bottom line
- **Legal pages** (`/admin/legal`): a tabbed workspace (Privacy / Terms, each with Write and Preview tabs; preview at desktop or phone width). Formatting toolbar (heading, bullets, link dialog that rejects unsafe URLs), word count, clickable section outline, unsaved-changes dot + guard, Discard, Ctrl/Cmd+S, "last saved by", how many customers accepted the current privacy version, and a confirm dialog before "ask every customer to accept again"
- **Workshop** (admin, internal; [workshop.md](./workshop.md)): a price **Estimator** (filament lines, waste, machine time, labour, failure, fees, three margin prices, saved estimates with tags, "save as product"), **Inventory** (parts, purchase lots with weighted-average cost, adjustments, history, low-stock), product **Costing** (bill of materials + print cost, margin) on each product's page, **Off-site sales** (table + kanban) for sales taken outside the website, and a dashboard that shows revenue and profit **by source** (online vs off-site). Packaged sales and online orders entering production use up stock; cancelling gives it back.
- **Design-your-own hub**: the clicker and name keychain services are shown in their own landing-page section, the footer, `/services` and call-to-action bands on the shop and the empty cart (not in the navbar). A service appears only once its product is set up.
- **Design presets**: for each product the owner can make ready-made colour designs ("Ocean", "Sunset"; product editor → Design presets) and choose how customers pick colours: **custom only** (as before), **a ready-made design only** (so the same few designs can be printed ahead and packed when an order comes), or **either** (pick a design, or "Make your own"). The server refuses hand-picked colours on a presets-only product. A design stores the colour of every part; if a colour is no longer offered, or the owner hides the design, customers do not see it, and if none can be shown the product falls back to custom colours. The order's job sheet shows "Design preset: Ocean" when a design was picked. Not built: counting pre-printed stock per design (roadmap F-20).
- **Admin agent** (the sparkles button on every admin page, or Ctrl/Cmd+J): a chat that knows which page you are on, looks up products, orders, stock and sales, and proposes changes (edit a product, costing, record a purchase, adjust stock, log an off-site sale). Each proposal shows before and after and nothing happens until you approve. See [ai-agent.md](./ai-agent.md).
- **Product studio** (Admin → Product studio): a new product starts from a **brief form** (name, short description, photos) — one button builds the whole marketing package (listing + cover/studio/lifestyle mockups, shown step by step) and the owner reviews it as a storefront-style posting preview. Then one AI chat per product with a product partner. For a new product, attach photos of the real print and the 3MF/STL: it writes the listing (copy, tags, price) and makes mockups; "Create product" makes it unpublished with its 3D file. The same chat then sets up ready-made designs and options ("suggest 4 designs", "designs only", "add sizes S/M/L"), each as a card you approve, with a 3D preview of each design, and checks the price against the costing. The image model is picked in the message box (your default preselected); switch it and ask again to compare, every mockup is labelled with its model. In AI settings you save OpenRouter / Ollama Cloud keys (encrypted) and pick the writing, agent and default image models (Google Gemini 3.1 Flash Image; the active model is marked in each list). See [ai-studio.md](./ai-studio.md).
- **Image gallery** (in the Product studio's right side, "AI images" tab): one-click AI pictures per product without chat — preset chips (Cover with the product's name overlaid, Studio, Lifestyle, Detail, Custom) plus an extra direction, and "Generate set" for Cover + Studio + Lifestyle. Turn each picture on the product or off (hidden, reversible), set the cover, regenerate, AI alt text, delete; every generation's model and USD cost is recorded. See [image-gallery.md](./image-gallery.md).
- **Email templates** (Admin → Email templates): every email the shop sends (order received, payment verified, payment issue, shipped) is editable with {{variables}}, preview with example values, test send, and restore to the built-in wording; wording rules (variables exist, no tax wording) are checked on save and on load. See [email-templates.md](./email-templates.md).
- **Design studio** (Admin → Workshop → Design studio): the clicker and name keychain designers inside the admin, with downloads instead of a cart, for orders received off the site. Download a 3MF (colours in one file) or a ZIP of STLs (one per object and colour). Uses the same limits, fonts and fit settings as the shop products, and the same server check. See [keychain-designer.md](./keychain-designer.md).
- **Name keychain designer** (`/keychain`): customers type a name and pick a style (name, name + icon, bag tag), one of 10 fonts, an icon, colours, plate shape, thickness (thin / standard / chunky) and keyring hole, see it in 3D, and order several names at once. Automatic price by length, lines, style, colours and thickness, all set by the owner. A standalone service like the clicker. See [keychain-designer.md](./keychain-designer.md).
- **AI picture redraw** (clicker designer): optional per product; flat colours or a 2-colour portrait from the colour inventory, with before / after examples on the choice screen.
- **Colours** (`/admin/colours`): the filament colours in stock (swatch + name, 2 to 24). Once saved they are the only colours offered anywhere: the clicker designer palette, colour options on products and name colours. Choices already on products that are not in the list are hidden (not deleted); the server also refuses them at add-to-cart and checkout. Not saved yet = nothing is limited.
- **Logos & branding** (`/admin/branding`): six upload slots, each showing where it is used, the exact size, allowed file types and a live preview: wide logo, dark-background logo, icon-only mark, browser-tab icon, phone home-screen icon, link-sharing image. Files are checked in the browser and again on the server; the page shows a preview of the tab, navbar and shared link; "Use built-in logos" restores the originals
- Product CRUD + **customization-schema builder** (options + color/size values; options and choices are editable; "Add all colours"; **auto-detect** from a 3MF)
- **Delete product** (refused when ordered: archive) and the **clicker designer as a standalone service** (not in the grid, not deletable)
- Payment verification queue: verify/reject with reason + **separation of duties**
- Order management: forward-only status transitions + **append-only history**
- **3MF upload auto-configures the product**: the example text in a Bambu Studio file becomes the name position, the example is removed, and the project's filaments become Colors, each offering every colour of the Colours list (delete what you do not want)
- **Name on the model**: click the 3D model to place the customer's name; the order download becomes a 3MF with the base and the name as separate parts (proof of concept, STL products)
- **Print job sheet** per order (colour + filament of every part, name, sizes, clicker design, colours to load, hand-set warnings), saved at checkout
- **Internal waybill** per order (A6 slip with barcode, ship-to, pack list and tick boxes) for our own tracking
- **Search title and description** for the home page (Store & footer)
- Shipping entry; **admin-only signed STL download** per order item
- **File uploads**: 3D models (**STL or 3MF**, ≤50 MB) and product photos (≤5 MB) go browser → S3 via presigned PUT; photo grid with delete
- **Customer image personalization**: an `image` option lets a customer upload artwork; the server verifies ownership + real image bytes; the admin previews it on the order
- **3MF**: multi-part, multi-color files preview in 3D; colors in the file are kept, uncolored parts take the customer's swatch
- Review moderation (approve/hide)
- **Account menu**: your name + email (bottom of the sidebar) and an avatar in the top bar open My account / View storefront / Sign out

## Known gaps / deferred
Full, tracked list with IDs: [roadmap-and-gaps.md](./roadmap-and-gaps.md). Headlines:
- Google sign-in on the production address is not yet confirmed end to end by the owner (G-05).
- No security headers (G-65), no second factor beyond the owner's Google account (G-66), no scheduled database backup or error monitoring (G-67).
- A removed product's URL answers HTTP 200 with the branded 404 page and `noindex` (G-68).
- No dark theme (G-30); review photos and option reordering are not built (G-17, G-19). A colour that is not one of the 3MF project's filaments shows in the preview and the order, but the print file keeps the designer's filament for that part (G-75).
- Emails only print to the console until SMTP is configured (G-23).
- **Phase 2**: in-browser STL generators ([plan](./phase-2-generators.md)).
