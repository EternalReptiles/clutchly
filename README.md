# Clutchly
Expo + Supabase app for reptile feeding, shed and breeding tracking. Each user signs up and sees only their own collection (enforced by Postgres row-level security).

## Setup
1. Create a free project at supabase.com. In SQL editor, run `supabase/schema.sql`. (Databases created from an older schema: run the files in `supabase/migrations/` in order.)
2. Put your project URL and anon/publishable key in `lib/config.ts` (already set for this project). They are public by design; never use the service_role / secret key. A `.env` file (see `.env.example`) overrides them, e.g. to point at a test project.
3. `npm install && npx expo start`, then scan the QR code with Expo Go. Notifications and purchases need a development
   build (`npx eas build --profile development`).

## Species
`lib/species.ts` lists every species a breeder can pick (pythons, dragons, monitors, geckos, skinks, turtles, Other), with
Latin names, aliases (used by CSV import and search) and typical days from ovulation/mating to lay, pre-lay shed to lay,
and lay to hatch. The Season tab suggests the middle of each range; each user can set their own numbers per species.

## Species templates and onboarding
`species_templates` (migration 008) holds shared starting values per species: feed intervals, feeding pause, pairing
start, and days from pre-lay shed / ovulation to lay and from lay to hatch. Every signed-in user can read it; nobody can
change it from the app (edit it with a new migration or in the Supabase dashboard). Seeded for Carpet, Bredli and
Diamond; Jungle and Coastal copy Carpet, and Children's, Spotted, Stimson's and Pygmy pythons copy the old Antaresia
values, which was taken off the species list (migration 025). Dates are for the southern hemisphere; northern-hemisphere users get them shifted by six months
(`lib/templates.ts`, tested in `tests/templates.test.js`).

New users see a one-time Welcome screen (`app/welcome.tsx`): hemisphere (guessed from the phone's timezone) and the
species they keep, with a preview; "Use these starting values" copies the templates into their own season settings
(never overwriting a routine they already have), or they can skip. The Season tab offers "Use starting values" per
species later. Users' edits are private and never change the templates. The app name comes from `brand.json`.

## Legal pages, support site and data export
- `/site` is a static support site (support, privacy policy, terms of use) built from `site/_templates` by
  `node scripts/build_site.mjs` (fills in the app name from `brand.json`). They are drafts for an Australian business with
  `[BRACKETED]` placeholders and must be reviewed by a lawyer. Host `/site` anywhere static and set `siteUrl` in `brand.json`.
- The app links to them from the login screen and Account > Help and legal.
- Account > Download my data (free for everyone) saves a JSON file of all the user's records, settings and 7-day photo
  links (`lib/exportData.ts`; share sheet on phones via `expo-sharing`, a download on the web).

## Genes and morph calculator
- `gene_library` (migrations 012-014): one generic list of single genes and line-bred traits (no species: any gene can
  be picked for any animal), with inheritance (recessive, incomplete dominant, dominant, line-bred), descriptions, super
  names and health warnings. `has_super = false` means the double-copy form isn't viable (Jaguar: always visual, Jaguar x
  Jaguar flagged as not recommended). Dominant genes look the same with one or two copies. Genes are also matched by
  name, so older records under a duplicate id still work. Read-only for users; add genes with a new migration.
- `morph_combos` (013): names for genes shown together (Sunglow, Moonglow, Snow, Ghost). The combination with the most
  requirements wins; other genes stay in the name ("Jaguar Sunglow het Axanthic").
- `user_genes`: a breeder's own private genes. `animal_genes`: each animal's genes (visual, super, het, or possible het
  with a %). Both sync offline and are in "Download my data".
- `lib/genetics.ts` (tested in `tests/genetics.test.js`): per-gene odds combined across genes, assuming independent
  inheritance; possible hets weighted by their %; exact fractions (1/16) when there are no possible hets; normal-looking
  babies' chance of being het; warnings with their chance; line-bred traits listed but not predicted. Hatchlings get the
  recessive hets they carry or may carry.
- Screens: genes on each animal (Edit genes, searchable), morph names on the Animals list, the calculator on every pairing
  and as a standalone screen (Pairings > Morph calculator), where each parent is one of your animals or made up.
- Overview tab (`lib/overview.ts`, tested in `tests/overview.test.js`): due now, the next 7 days (feeds, estimated lays and
  hatches, season dates), refusal streaks of 3+, estimated dates that passed with nothing recorded, and the last 7 days.

## Free and Pro
- Free: up to `free_animals` owned animals (table `app_limits`, currently 10; animals marked Sold don't count, and
  marking one back as owned is checked against the limit too) with every record-keeping feature, photos and data export.
  Pro (RevenueCat entitlement `pro`): unlimited animals and morning notifications.
- Pro status lives in `subscriptions`, written **only** by the `revenuecat-webhook` Edge Function (checks the
  `REVENUECAT_WEBHOOK_AUTH` secret; ignores out-of-order events; optional `REVENUECAT_SECRET_API_KEY` to re-read status
  from RevenueCat). Users can read their own row and nothing else. Migration `009_subscriptions.sql`.
- Enforced by the database, not the app: a trigger refuses animal number 11 for non-Pro users (with a per-user lock so
  parallel adds can't slip through); photos are free (migration 026 dropped the Pro check from the table and storage policies); the
  daily-digest function only notifies Pro users. Nothing is ever deleted or locked when Pro ends. Complimentary Pro (your own and the reviewer
  account) is set by hand with `last_event_type = 'MANUAL'` (see migration 010) and is never changed by store events.
- App: `lib/purchases.ts` (react-native-purchases; logs in with the Supabase user id), `app/paywall.tsx` (yearly
  subscription with price and renewal terms, restore, redeem a code, terms and privacy links), `lib/plan.ts`.
  Keys and product ids are in `brand.json`; until real keys are added, purchases are switched off.
- Tests: `tests/revenuecat.test.mjs` (webhook rules), `tests/plans.test.mjs` (free vs Pro vs lapsed, against Supabase),
  `tests/plans.e2e.js` (limits in the app). Store setup steps: `docs/LAUNCH_CHECKLIST.md`.

## Logo, icon and splash
The mark (a python brooding a clutch of eggs, engraved style) is drawn by code, so it can be tweaked and regenerated:
1. `python3 scripts/draw_logo.py` writes `assets/source/clutchly-mark.svg`
2. `node scripts/render_svg.js assets/source/clutchly-mark.svg assets/logo.png 2048` (or export the SVG to PNG with any tool)
3. `python3 scripts/make_icons.py` writes the app icon, Android adaptive icon, splash image, favicon and login logo into `assets/`

To use a different logo, put it at `assets/logo.png` (black on white or transparent) and run step 3.

## Offline mode
Breeding rooms often have poor signal, so the app works from a copy of the user's data kept on the phone (`lib/store.ts`):
- Every screen reads the local copy. Changes are applied on the phone straight away and queued; the queue is sent in order
  as soon as the server can be reached (retried every 15 seconds while offline, and whenever the app is reopened).
- New rows get their ids on the phone (UUIDs), so a retried insert can never create a duplicate.
- Each sync downloads only rows the server received since the last one (`synced_at`) and deletions made on other
  devices (`deleted_rows`). Migration `005_offline_sync.sql`.
- The header shows "Offline · N to sync" while changes are waiting, and "Sync problem" if the server rejected a change
  (that change is undone on the phone and the data reloaded). Signing out with unsynced changes asks first.
- Adding photos and changing account settings need a connection.

**Conflict rule: last write wins.** Every row records when it was last edited (`updated_at`, set on the device that made
the edit, even offline). When two devices change the same row, the edit made later wins, even if it reaches the server
first; an older edit that arrives later is ignored (enforced by the `clutchly_touch` trigger). If one device deletes a row
that another edits offline, the delete wins. Changes to different rows never conflict.

## Photos
Each animal can have several photos (`lib/photos.ts`, `lib/PhotoGallery.tsx`), chosen from the library or taken with the
camera, resized to at most 1200 px on the long edge and saved as JPEG (about 150-250 KB) before upload.
- Files go to the private `animal-photos` bucket at `<user id>/<animal id>/<photo id>.jpg`. Storage policies only let a user
  read or write inside the folder named after their own user id; images are shown through signed URLs (valid 1 hour).
  The bucket only accepts JPEG, up to 5 MB.
- `animal_photos` lists each animal's photos (one is the cover, shown on the Animals list) and syncs like other data.
- Deleting a photo, an animal or an account queues the files in `photo_cleanup`; the hourly `daily-digest` function
  removes them from Storage (photos deleted while online are also removed straight away). Migration `006_photos.sql`.
- Adding photos needs a connection; viewing needs one unless the image was already loaded.

## Growth chart and history
The animal screen shows a growth chart (weight over time, drawn with `react-native-svg`; tap or drag to read a point), the
average number of days between sheds, and the share of feeds refused in the last 90 days, plus the five most recent
entries. "Full history" filters by type (feeds, sheds, weights) and date range; tap any entry to edit its date, result,
food, weight or note, or to delete it. The calculations are in `lib/history.ts` (unit-tested in `tests/history.test.js`).

## Hatchlings
Once a pairing has a hatch date (live-bearers: a birth date), "Create hatchlings" asks for the clutch size, fertile eggs,
how many to add and an ID pattern, previews the names, then adds them as animals: species from the mother, sex Unknown,
hatch date, linked to both parents and to the pairing. The pairing's clutch and fertile counts are updated.
- ID pattern placeholders: `{YYYY}` / `{YY}` hatch year, `{###}` running number (one # per digit), `{MOTHER}` `{FATHER}`.
  Numbering continues after the highest existing ID with that pattern and year; the pattern is remembered per user.
- Animal screens show parents and offspring. Deleting a parent keeps the offspring and clears the link.
- Sex can now be Female, Male or Unknown (fed on the female interval; not offered for pairings).
- Migration `007_hatchlings.sql` (parent/pairing links, checked to belong to the same user).

## Push notifications
Each morning (at the hour and timezone the user picks in Account > Notifications) the `daily-digest` Edge Function sends
one notification per alert type, only when something is due: feeds due today (skipping Sold animals and species in their
feeding pause), lays/births expected in 7 days, and a species' pairing start in 3 days. Nothing is sent on quiet days.

How it fits together:
- `device_tokens` (one row per phone; `register_device_token()` moves a token if the phone signs in to another account)
  and `notification_settings`, both with row-level security. Migration `003_notifications.sql`.
- `supabase/functions/daily-digest/`: `digest.ts` holds the rules (unit-tested in `tests/digest.test.mjs`); `shared/` is a
  copy of `lib/logic.ts` and `lib/species.ts` made by `node scripts/sync_function_shared.mjs` (re-run it after changing those).
- pg_cron calls the function at 1 minute past every hour (`004_notification_cron.sql`); the function only sends to users
  whose chosen hour has just started locally, once per day. The call carries a shared secret (`CRON_SECRET` on the function,
  `clutchly_cron_secret` in the database vault). The service role key exists only inside the function.
- Tokens are removed on sign out, when the user turns notifications off for a phone, when Expo reports a phone as gone,
  and with the account.

The app asks for permission only when the user taps "Turn on" (Account, or a one-time card on Overview once they have animals).

Remote notifications do not work in Expo Go. To try them you need a development build:
1. `npx eas init` (links the app to an Expo project and writes its projectId into app.json).
2. Android: create a Firebase project, add the Android app `com.eternalreptiles.clutchly`, put `google-services.json` in the
   project and set `"googleServicesFile": "./google-services.json"` under `android` in app.json, then upload an FCM V1
   service-account key with `npx eas credentials`. iOS: needs an Apple Developer account; EAS sets up the push key.
3. `npx eas build --profile development --platform android` (or ios), install it, sign in, Account > Turn on notifications.

Deploying the function after changes: `supabase functions deploy daily-digest --no-verify-jwt` (Supabase CLI), or the
Management API. Test it with `CRON_SECRET=... node --env-file=.env tests/digest.function.test.mjs`.

## Password reset emails
In Supabase, **Authentication > URL Configuration > Redirect URLs**, add:
- `clutchly://reset-password` (the installed app)
- `exp://**` (only while testing in Expo Go)

Without these, the link in the email opens the Site URL instead of the app.
Supabase's built-in email sender only delivers to your own team's addresses and a few emails an hour; set up your own SMTP (see below) before other people use the app.

## Feed entries and holds
- A feed is **Fed** (`ok` true), **Refused** (false) or **Not offered** (null: skipped on purpose; moves the schedule on
  but isn't counted as a feed, a refusal, or part of a refusal streak).
- **In shed** is an entry (`kind = 'in_shed'`, migration 023); the animal counts as in shed until a Shed is logged after
  it. "Not in shed after all" on the animal page deletes it.
- `feedHold` (`lib/logic.ts`, also used by the daily digest): no feeds are due while in shed, or while a pairing has an
  Introduced date but no Male removed date (and no eggs yet), for both animals. Overview lists them as "Paused", the
  animal page says why, Feed several shows it. `animal_status` gains `in_shed` (still `security_invoker`).
- Animal IDs are unique per account (ignoring case and spaces): the animal page refuses one already in use ("This ID
  already exists"), Bulk add skips it, and the unique index `animals_unique_name` (migration 024) backs this up for
  offline adds that sync later. A handover copy whose ID the buyer already uses gets " (2)" etc. Pairing and calculator
  choices (`lib/AnimalChooser.tsx`) show species, genes and hatch date.
- Label text is laid out before printing (`labelText` in `lib/labels.ts`): measured with Helvetica widths, each line
  steps down in size (or wraps to a second line) until it fits beside the QR code, so the printer never cuts a name or
  sex off. The printed page and the PDF use the same lines; `tests/labels.test.mjs` checks long names on every size.
- Saving on the phone (`lib/store.ts`): a change you make is written to storage straight away (and again when the app
  goes to the background or the page closes), so closing the app right after Save keeps it. Signing out clears it.
- Printing labels from the iPhone home-screen web app: iOS ignores print there (and in pages it opens), so Print makes
  the labels as a PDF (`lib/labelsPdf.web.ts`, jsPDF, same sizes as the printed page via `labelMetrics`) and opens
  the share sheet, which has Print. Save PDF on the web downloads the same file.

## Animals list
Search matches ID, species and genes (every word typed). **Sort & filter** (`lib/animalFilter.ts`,
`tests/animalFilter.test.mjs`): sort by ID, species, longest unfed, youngest or newest added; filter by sex, species,
owned/sold and not fed for 14/30/60+ days (owned only). Remembered on the device (`clutchly.animalFilter`). The quick
log on an animal's page has a **Note** that goes with the next entry only. Browser checks against a fake Supabase:
`tests/list.mock.e2e.js` (helper `tests/mockSupabase.cjs`).

## Feed several
`app/feed.tsx`: one date and food for many animals at once; each is marked Fed or Refused, or left out. Opened from
Overview ("Feed all N", with everything due already marked Fed) or the Animals tab ("Feed", nothing marked), with a
species filter, "Mark due as fed" and "Mark all as fed". Saves through the local store, so it works offline.

## Handing an animal over to its buyer
On an animal's page, "Make a handover link" gives a one-time link (`https://clutchly.com.au/app/claim/XXXXX-XXXXX`,
30 days) to send the buyer. The buyer opens it (signed out they see what's being handed over, sign in or sign up, and
come back to it) and taps "Ask to add to my collection". The seller sees the request, with the buyer's name, licence
and address, on Overview and the animal's page, and approves or declines. Approving gives the buyer their own copy:
the animal, its feeding, shed and weight history, genes (the seller's private genes are recreated in the buyer's list)
and photos, with "From <seller> on <date>. Parents: X × Y" in the notes; the seller's licence details go to the buyer;
the seller's animal is marked Sold. The seller's notes and entry notes only go if they tick "Include my notes".
Declining (or the buyer withdrawing) clears the request and the link works again. Buyers can also type the code (new
animal screen, Bulk add), and come back to the link to see whether it was approved.
- Migrations `015_transfers.sql` (table `transfers`; nobody writes it directly), `020_handover_approval.sql`:
  `create_transfer`, `cancel_transfer`, `transfer_preview` (also signed out, by code), `accept_transfer` (now only asks:
  one request at a time, licence and plan room checked), `withdraw_request`, `decline_transfer` and `approve_transfer`
  (the copy; the buyer's free limit applies, checked with `clutchly_pro`, since `is_pro` only answers for the caller).
- Edge Function `handover-approve` (JWT verification off; it passes the seller's token to `approve_transfer`) then
  copies the photo files into the buyer's folder with the service role, which storage needs.
- App: `lib/transfers.ts`, `lib/Handover.tsx` (the seller's card), `app/claim/[code].tsx`, `app/claim/index.tsx`, and
  the "Handover waiting for you" card on Overview. Handovers need a connection; the copy reaches the buyer's phone with
  the next sync.
- Tests: with "Confirm email" on, pass `SUPABASE_SECRET_KEY` (tests only) so `tests/signup.mjs` creates confirmed
  accounts; `tests/transfer.test.mjs` (71 checks) and `tests/handover.e2e.js`.

## Bulk handover
Animals tab › **Hand over** (`app/handover.tsx`): pick several animals for one buyer, then either make one link (buyer
uses the app, below) or one PDF of their buyer records (`makeBuyerPdf` in `lib/buyerPdf.ts`, each animal from a new
page; optionally marks them Sold; `tests/bulkpdf.mock.e2e.js` runs it against a fake Supabase). Until migration 027 is
applied, making a link says bulk links aren't switched on yet. Migration
`027_handover_batches.sql`: a batch is ordinary handovers (one per animal, via `create_transfer`) sharing a `batch`
code, which is the link's code. `create_transfer_batch` (refuses animals that aren't yours or already have a request
on their own link), `batch_preview` (signed out too; each animal as `transfer_preview`), `request_batch` (the buyer
asks for all still waiting; needs room on their plan for all of them), `withdraw_batch`, `decline_batch`,
`cancel_batch`. Approving calls the `handover-approve` Edge Function once per animal (`approveBatch` in
`lib/transfers.ts`), so photos copy as usual. The claim page shows a batch with `lib/BatchClaim.tsx`; Overview groups
a batch's requests into one card; an animal's page links to its batch. Tests: `tests/sql/handover_batches.test.sql`
on a local Postgres (see its header).

## Buyer record (PDF)
For a buyer who doesn't use the app: "Buyer record (PDF)" on an animal's page (`lib/SaleRecordCard.tsx`) makes an A4
record with the animal's details, genes, parents, cover photo, the seller's licence details, the buyer's (typed in,
filled from an accepted handover, or left as lines to write on), date of sale, price, optional notes and the whole
feeding, shed and weight history. Built by `buildRecord` in `lib/saleRecord.ts`; the web app draws it with jsPDF
(`lib/saleRecordPdf.web.ts`) and shares it (`lib/pdfShare.ts`, also used by labels), phones print `recordHtml` with
expo-print. It doesn't change the animal's status. Tests: `tests/saleRecord.test.mjs` (see its header).

## Wildlife licences
Account > Wildlife licence saves the user's licence once (full name, number, state, class, expiry, address, phone;
table `licences`, private to its owner). Every handover swaps them: the seller needs full name, licence number and
address saved to make a link, and the buyer needs the same to accept (checked by the database, migration
`018_licence_required.sql`, whatever app version calls it). Both sets are copied into the handover when it's accepted
(so the record doesn't change if a licence does) and never travel through the link before. Both sides see the other's
details on the animal page (the seller sees the buyer's with the request), and Account > Sales and purchases lists every handover with them (shareable as text).
Accepted handovers are kept as each side's record even if the animal or the other account is deleted later. With no
business name on the link, the buyer's note says who it's from using the seller's licence name. Migrations
`016_licences.sql` and `018`; `app/licence.tsx`, `app/records.tsx`; checked in `tests/transfer.test.mjs` and
`tests/handover.e2e.js`.

## Incubation log
On a pairing once eggs are laid (not live-bearers): the incubator's name and target temperature, and readings with
temperature, humidity, good eggs and a note. The card shows the day of incubation (lay day = day 0, stopping at the hatch
date), ranges, the latest good-egg count against the clutch size, when eggs were last checked, and readings more than
1 °C from the target in red. Readings save straight away and sync offline (table `incubation_logs`, migration
`017_incubation.sql`; a table new to a phone's cache is loaded in full on its next sync). Logic in `lib/incubation.ts`
(`tests/incubation.test.js`), screen in `lib/IncubationLog.tsx` (`tests/incubation.e2e.js`).

Day counter: `incubationDay`/`dayText` in `lib/logic.ts` (lay day = day 0, "of ~N" from the species' lay-to-hatch
figure; nothing for live-bearers, after hatch or for a future lay date). Shown large at the top of the pairing, on the
Pairings list, and in an **Incubating** section on Overview (`overview().incubating`, closest to hatch first;
`tests/overview.test.js`).

## QR labels
Animals tab > Labels (or Print label on an animal) prints labels for tubs and enclosures: a QR code with the animal's
name, morph, species, sex and hatch date. Sizes (`lib/labels.ts`, exact millimetres so they print at 100%): A4 sheets
of 21 (63.5 × 38.1 mm, Avery L7160) or 14 (99.1 × 38.1 mm, L7163) with "labels already used" to start part-way down a
sheet, and label printers at 62 × 29 mm (Brother DK-11209) or 57 × 32 mm (Dymo 11354), one per page. Phones use the
system print dialog or Save PDF (`expo-print`); the web prints from a hidden frame. The QR code is the animal's web
address (`https://clutchly.com.au/app/animal/<id>`), so any phone camera opens it; the app's Scan button (Animals tab,
`app/scan.tsx`) opens it in the app: `expo-camera` on phones, and in the web app the browser's camera with
`jsqr` (`lib/WebScanner.tsx`, so it works in iPhone Safari too). A label link opened while signed out on the web is
remembered and opened after signing in. `tests/labels.test.mjs` renders every size and
decodes its QR code; `tests/labels.e2e.js` checks the print screen.

## Help and support
- `help.json` holds the help questions (sections, `**bold**` for button names). The app's Help screen
  (`app/support/index.tsx`, searchable, built in so it works offline) and the website's support page
  (`scripts/build_site.mjs` fills `{{FAQ}}` in `site/_templates/support.html`) both use it: edit it, then run
  `node scripts/build_site.mjs`.
- Contact support (`app/support/contact.tsx`): topic, reply email (filled in when signed in) and message, sent with
  the app version, platform, plan and animal count. Works signed out (the sign-in screen links to Help).
- Edge Function `support-message` (JWT verification off): validates, limits each sender (5 an hour per connection,
  3 in 10 minutes per email), ignores a hidden bot field, saves to `support_messages` (migration 021; no app access,
  read it in the Supabase Table Editor) and emails it to `SUPPORT_TO` through Resend with Reply-To set to the sender.
  It never emails the sender. Secrets: `SUPPORT_TO` (set: support@eternalreptiles.com.au) and `RESEND_API_KEY` (a
  Resend API key with sending access; until it's set, messages are saved but not emailed).
- The routes are under `/support`, not `/help`: signed out, expo-router opens the first allowed page alphabetically,
  which must stay `/login`.
- Test: `tests/help.e2e.js`.

## Home screen (web app)
`public/index.html` is the web app's page (Expo uses it instead of its own template). It adds the home-screen icon
(`site/apple-touch-icon.png`, 180 px), the manifest (`site/site.webmanifest`: name, 192 and 512 px icons, opens `/app/`
full screen) and the iPhone settings (title, full screen). The website pages link the same files. The icons are made
from `assets/icon.png`; regenerate them if the icon changes. On an iPhone, a home-screen web app has its own storage,
so people sign in once more there.

## Tests
"Confirm email" is on in the live project. The database tests (`rls`, `plans`, `transfer`, `digest.function`) and
`tests/handover.e2e.js` work there when given `SUPABASE_SECRET_KEY` (they then create already-confirmed throwaway
accounts and delete them). The other browser suites sign up through the app, so run them against a test project with
"Confirm email" off (point `.env` at it).
- `npm run typecheck`
- `node --experimental-strip-types tests/digest.test.mjs` and `tests/revenuecat.test.mjs`: notification and webhook rules. `tests/templates.test.js`: hemisphere shifts. `tests/incubation.test.js`: incubation summary. `tests/labels.test.mjs`: label layouts and QR codes (see its header).
- `RC_AUTH=... CRON_SECRET=... node --env-file=.env tests/plans.test.mjs`: free vs Pro vs lapsed, enforced by the database. Tests that need Pro use `tests/makePro.cjs` (sends the webhook a sandbox purchase). `tests/history.test.js` and `tests/hatchlings.test.js`: stats and ID patterns (see the comment at the top of each).
- `node scripts/sync_function_shared.mjs --check`: the Edge Function's copy of the rules is up to date.
- `RC_AUTH=... node --env-file=.env tests/transfer.test.mjs`: handovers, including every refusal (wrong code, own animal, used, cancelled, buyer's free limit).
- `node --env-file=.env tests/rls.test.mjs`: signs up two throwaway accounts and checks that neither can read or change the other's data (needs "Confirm email" off in Supabase while it runs).
- `tests/ui.e2e.js`, `tests/import.e2e.js`, `tests/reset.e2e.js`, `tests/species.e2e.js`, `tests/offline.e2e.js`, `tests/photos.e2e.js`, `tests/history.e2e.js`, `tests/hatchlings.e2e.js`, `tests/onboarding.e2e.js`, `tests/export.e2e.js`, `tests/plans.e2e.js`, `tests/feed.e2e.js`, `tests/handover.e2e.js`, `tests/incubation.e2e.js`, `tests/labels.e2e.js` and `tests/help.e2e.js`: click through the web build with Playwright; see the comment at the top of each file.

## Store readiness
- `brand.json` holds the name, identifiers, version, site address, support email and RevenueCat keys; `app.config.ts`
  builds the Expo config from it (permission text, no-encryption declaration, iOS privacy manifest, blocked Android
  permissions). iPad support is off for version 1.
- `eas.json`: `development` (dev client, internal), `preview` (internal test builds, Android APK) and `production`
  (store builds; build numbers increase automatically).
- `scripts/check_release.mjs` lists placeholders that must be replaced before a store build.
- Reviewer account: `scripts/seed_demo.mjs`. Store text, privacy answers and screenshot plan: `/store`.
  Launch steps: `docs/LAUNCH_CHECKLIST.md`; production database: `docs/SUPABASE_PRODUCTION.md`.

## Not built yet
Nothing from the plan; see the checklist below.

See `docs/LAUNCH_CHECKLIST.md` for everything that needs doing outside the code.
