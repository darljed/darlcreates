# Email templates

> Last updated: 2026-12-04. Source: `src/lib/email-templates.ts`, `src/lib/email.ts`,
> `src/components/admin/email-templates-editor.tsx`, `src/app/(admin)/admin/emails/{page,actions}.ts`,
> site_content `emails`.

Admin → **Email templates** is the single home of every email the shop sends: the owner edits the subject and body of
each one, uses its variables, previews it with example values, can send themselves a test, and either keeps it or
restores the built-in wording. Nothing else in the shop composes customer emails by hand — all senders go through
`sendOrderEmail`, which renders the saved template (or the built-in default) and never lets a typo or a banned word
reach a customer.

## The designed email (HTML)

Every email is sent as designed HTML with the plain text as fallback. The design mirrors the app's design system,
translated to hex (email clients do not support oklch): a warm-paper backdrop with a white rounded card, a primary
(#0077A5 = --primary) accent bar on top, the brand header, the body at comfortable reading size, and a tinted
(#E2EFF7 = --sidebar) footer — all inline styles, since email clients ignore style sheets. `renderEmailHtml` escapes
every dynamic string before anything is wrapped in markup.

- **Header**: the shop's main logo (from Logos & branding; the built-in one until the owner uploads their own) or the
  shop name in the brand colour, plus the optional **header line** below it.
- **Body**: the template's wording with its variables filled in.
- **Footer**: the optional **footer text**, then automatically the shop's contact (name, email, phone, address from
  Store & footer) and a line explaining why the email was sent.

The logo image must be absolute to load in an inbox: setting `EMAIL_PUBLIC_URL` (configuration.md) turns the logo on;
without it emails show a text header instead.

## The templates

| id | Sent when | Variables |
|---|---|---|
| `welcome` | A new account is created (account-related; explains how to order, start to finish) | `customer_name`; the built-in **How to order** link renders as a button (and a plain link in the text version), pointing at `/how-to-order` |
| `placed` | Order placed (before paying) | `customer_name`, `order_number`, `total` |
| `payment_verified` | Payment verified → order `paid` | `customer_name`, `order_number` |
| `payment_rejected` | Reference rejected (order stays unpaid; the reason is included) | `customer_name`, `order_number`, `reason` |
| `shipped` | Order → `shipped` | `customer_name`, `order_number`, `carrier`, `tracking` |

Adding a new email to the shop means: add it to `EMAIL_TEMPLATES` in lib/email-templates.ts (default wording + its
variables with samples) and send it with `sendOrderEmail(to, id, vars)` — it is then automatically editable in the
admin UI. A template may also carry a built-in `cta` (label + path): the designed email shows it as a button and the
text version as a plain link, resolved against the public origin (`src/lib/seo.ts`).

The **Header & footer** panel at the top of the editor edits the two shared lines; they apply to every template at
once (a per-template restore keeps them; restore-all clears them too).

## Storage and rendering

- Overrides live in the `emails` document of `site_content` (`{ templates: { <id>: { subject, body } }, layout: {
  header, footer } }`), saved by `saveEmailTemplates` (store) after `buildEmailTemplatesDoc` checks them. A missing
  or unreadable entry falls back to the built-in wording (safe on load; the save path refuses instead), for both the
  templates and the shared header/footer.
- `buildEmailTemplatesDoc` refuses: a variable the template does not declare (a typo like `{{order_numer}}` would
  otherwise reach the customer silently), too-long subjects/bodies (200 / 4000 characters), and any wording the shop
  never uses ([docs/decisions.md](./decisions.md): tax wording and the like — same rule as store copy).
- `renderTemplate` replaces `{{var}}` with the caller's values, removes leftover `{{tokens}}`, collapses blank runs
  and stray double spaces. Emails are plain text.
- Sending stays best-effort: with SMTP configured the email goes out (`SMTP_HOST`, `SMTP_USER`, `SMTP_PASSWORD`,
  `SMTP_PORT` in [configuration.md](./configuration.md)); without it the text prints in the server console, and a
  send failure never blocks the order mutation.

## The editor (Admin → Email templates)

The **Header & footer** panel first (see The designed email), then one panel per email in the order they are sent,
each with two tabs: **Edit** (subject and body fields, the template's variables as click-to-insert `{{variable}}`
chips with the sample value on hover) and **How customers see it** — the designed email rendered exactly as it
arrives, brand header, body and footer, with the example values filled in. **Test send** emails the example to the owner's account address, and **Restore** puts one template back to
the built-in wording. One **Save templates** button writes the whole set (checked server-side); **Restore all
defaults** discards every override. The header shows when the set was last saved and by whom.

The wording rules are enforced again on every load (see the `emails` document rules above), so a corrupted document
can only degrade to the built-in wording, never to a broken email.

## Tests

`npx tsx scripts/test-email-templates.ts` (registry + rendering pure; the store round-trip needs the database):
registry integrity, banned wording, variable substitution, unknown-token removal, override merge / fallback rules,
refused saves leaving the stored document untouched, and reset-to-built-ins.
