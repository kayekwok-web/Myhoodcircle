# My Hood Circle (MHC)

Browse local activities that people already know about, an ongoing coupon list and Local Buzz good-news stories. Local Buzz is read-only; activities and coupons can be posted from the Post page.

MHC is not a social network, booking platform, or navigation app. Organiser source sites remain authoritative for full details.

## Dec 1 launch scope

- **Activity feed** — search and filter activities (including by organiser); repeating activities show a repeat label. Post an activity (one-time or repeating, optionally attached to one of your coupons) from **Post**; editing is not available
- **Ongoing coupons** — a simple list of local merchant offers with keyword search; expired coupons drop off automatically
- **Post** — two choices: Create an activity (optionally attach one coupon) or Create a coupon (optionally link it to one activity). One activity, one coupon
- **Local Buzz** — read-only list of posted good-news stories, nearest first
- **Account** — Google sign-in, or Cursor-verified email + MHC password (postcode optional)
- **PWA** — installable; an optional dismissible guide shows the right Add-to-Home-Screen steps for iPhone/iPad Safari, Android and desktop browsers
- Share and Directions on activity cards; maps via Leaflet + OpenStreetMap

Awards and voting (including the Christmas award), reports, promo banners and surprise coupons are removed from the app for launch; their database tables are left in place and unused. Saved hearts and in-app notifications are back, scoped to activities posted by people (see "Organiser profiles" and "Saved activities and notifications" below).

## Run locally

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:43123](http://127.0.0.1:43123).

Optional env (see `.env.example`):

```bash
cp .env.example .env.local
# MHC_SESSION_SECRET=   # sign account cookies (use a long random string in prod)
# DATABASE_URL=         # omit locally to use in-memory PGlite
# NEXT_PUBLIC_MAPBOX_TOKEN=  # optional; mock Norfolk locations otherwise
# MHC_HIDE_WARNING_THRESHOLD=10  # hides before an organiser sees the warning
# MHC_TESTER_SECRET=     # 24+ chars; unlocks the simulated viewer and drafts in production builds
# MHC_TESTER_EMAILS=     # comma-separated emails allowed to view unpublished items
# GOOGLE_CLIENT_ID=      # Google OAuth web client ID. Never commit the secret.
# GOOGLE_CLIENT_SECRET=
# GOOGLE_REDIRECT_URI=https://myhoodcircle.com/api/auth/callback/google
```

## Drafts, My schedule and safety

- Activities and coupons can be saved as drafts. Drafts never appear in public lists, and a draft's page returns 404 except for an authorised tester.
- `/account/schedule` (My schedule) shows Drafts, Upcoming and Past (grouped by year). Own and co-organised activities, and own coupons, have a Copy button that opens a prefilled create form (content only: no coupon link, no co-organisers, and for coupons no payment). Copies keep the original dates, so check them before saving.
- User-supplied links must be `http://` or `https://`. They are checked on write and again when rendered.
- Tester access: with `MHC_TESTER_SECRET` unset, production builds deny the simulated viewer and all draft access. A tester sends the secret in the `x-mhc-tester` header and their email must be in `MHC_TESTER_EMAILS`. Never enabled on a hosted app.

```bash
npm test   # node --test, no extra dependencies
```

## Organiser profiles

- Every account has a built-in **Myself** profile (short form: no price, booking link, co-organisers or detailed contact; a safety reminder is shown). Up to 10 more profiles can be added (government, business, charity, community group, performer). Only a **government / public sector** profile is verified: it needs a work email confirmed with a 6-digit code, then shows "Verified" with its domain (the personal part of the address can be hidden). Other types show "Not verified" and need no email. A profile can carry a logo or photo and default phone, email, address and website.
- A profile may show "✓ @domain" next to its name. Free webmail domains default to off.
- Activities and coupons keep a link to the profile they were posted as. The create form's **Posting as** row picks the profile; it fills in the contact details and offers "Use <organiser>'s address".
- Deleting a profile moves its activities back to drafts and pauses its coupons (`paused_at`). There is no payment system yet, so coupons also carry `payment_required`.

### Yearly verification campaign

Every year profiles are asked to confirm their organiser still works there. All numbers are configuration (`src/lib/campaign-config.ts`, `MHC_CAMPAIGN_*`): the campaign opens on 1 Dec by default, a first email goes to profiles last verified 6+ months ago, one reminder follows after 14 days, and a profile still unverified 14 days after that is hidden (not before 1 Jan). Hidden profiles and their activities and coupons disappear from public lists; their owner sees a blocking **Please verify** dialog with three buttons (send a verification link, use a different email, I no longer work here), and any co-organisers get one notice email per batch. Nothing depends on a single run finishing on a fixed date: each run does a bounded batch and the next picks up where it stopped.

Emails are only ever queued inside request handlers; the worker sends them. Schedule it externally:

```bash
# every 5 minutes: send due emails
curl -fsS -X POST -H "Authorization: Bearer $MHC_JOB_SECRET" https://<host>/api/jobs/mail
# hourly: queue campaign batches (also: all | pause | resume)
curl -fsS -X POST -H "Authorization: Bearer $MHC_JOB_SECRET" https://<host>/api/jobs/campaign
```

With no `DATABASE_URL` (local PGlite) `npm run dev` also starts an in-process worker (`src/instrumentation.ts`); set `MHC_INLINE_WORKER=1` or `0` to force it on or off. Resend delivery events post to `/api/webhooks/resend` (bounces and complaints stop further mail to that address). Every promotional email carries a one-click unsubscribe; unsubscribing never blocks sign-in codes, verification links or co-organiser invites.

## Activities

- **Page order**: Posting as, Basic info (title, category, highlights), Date & time, Entry Details, Location & Map Pins, Contact & links, Activity Details (up to 2000 words), Additional notes, Updates & publishing. The last profile used is remembered; **Myself** uses the short page.
- **Where**: the main location is searched in our own database first (names, partial addresses, postcodes, case-insensitive); only if nothing matches, or someone asks for more, OpenStreetMap is queried. Then any number of named points (type, address, note, coordinates) on a Leaflet map: click to place, drag to adjust, reorder, focus. A point is shared with all organisers, saved for its owner, or kept on this activity only; nudging a point never moves the shared place. Location tags (wheelchair accessible, parking, free parking, ...) plus an "Others" box.
- **Date & time**: single (one day or a continuous multi-day run) or recurring, with three master patterns: every N days/weeks/months/years; the Nth date of every month or year (a date that does not exist, such as the 31st, is skipped, never moved); or the first/second/third/fourth/last weekday of every month. Individual dates can be edited (this one, this and future, or all), cancelled (and restored) or added, without touching the master rule.
- **Who it's for**: age bands, SEN, wheelchair access, family facilities, price rows (age range, price, remarks) with quick tags, and booking (drop in / required / recommended, optional link). Cards show e.g. "Free", "Free, Booking recommended" or "£10 Booking required". Search filters include "Drop in" and "Free parking". Every contact field has its own Hide toggle.
- **Entry Details**: Booking recommended or required shows one box for a booking link or a phone number (a link becomes a Book button, a number a call link). **Location & Map Pins**: a new activity starts from the chosen profile's address (searched in our database first, then OpenStreetMap), and an extra box takes the spot inside it, e.g. "Football Pitch A, Room 201".
- **Contact & links**: name, email, phone and website/social start from the profile and can be changed per activity, with extra links. When an email is filled in, **Invite to manage** invites that person (a new activity is saved as a draft first). Each invite shows Pending, Accepted or Rejected; the invited person can decline from the email link and the owner can invite again.
- **Series length**: a repeating activity runs up to the end of the year it starts in (31 Dec; for a start in Sep–Dec, the next year's). A later "until" date or a large count is cut there and the form shows a tip.
- **Publishing**: *Notify saved users of updates* (on by default) replaces the old prompt. Publishing needs the confirmation that the activity is real; drafts do not.
- **Co-organisers**: the owner invites people by email. They can edit the description, dates, location, access details, notes and contact, and cancel; they cannot change the title, category, price, booking link, who posts it or coupons, and cannot delete.
- **Cancel**: marks the activity cancelled (it still opens, with a banner) and tells everyone who saved it.

### Place search, maps and licensing

- Tiles and the outside place lookup come from OpenStreetMap. The data is ODbL: keep the "© OpenStreetMap contributors" attribution that the map and search show.
- Outside lookups use the public Nominatim service (`nominatim.openstreetmap.org`) under its usage policy: at most about 1 request a second, a real User-Agent, no bulk or as-you-type use. The form waits 400 ms and 3 characters before looking outside, the route is rate limited, and chosen results are stored in `saved_places` so the same place is never looked up twice. For heavier traffic use your own Nominatim or a paid geocoder. `MHC_GEOCODER_COUNTRIES` (default `gb`) and `MHC_GEOCODER_CONTACT` tune it. No API keys are used or sent to the browser.

## Saved activities and notifications

Hearting a user-posted activity is stored on the account (`/api/likes`) and merged with hearts saved on the device. When a published activity changes date, time or place the people who saved it are emailed unless the owner turned *Notify saved users of updates* off; cancelling always notifies them, in the app and by email. The account page lists the notifications.

## Account page

Profile (display name up to 60 characters, bio up to 300, plain text only), photo, language, email (read-only, from the Cursor sign-in), change password, the Hidden list, sign out and delete account all live on `/account`. My schedule is its own header item.

- Photos: PNG, JPEG or WebP, up to 2 MB, checked by content type and magic bytes (SVG is refused), resized to 256px WebP when `sharp` is available, stored in `user_avatars` and served from `/api/avatar/<random key>` with `nosniff` and a script-less CSP. Uploads are rate limited; initials show when there is no photo.
- Language: English is the only language offered, because it is the only one the app has copy for.
- Delete account: typed `DELETE` confirmation, then the profile, photo, hides, drafts, published activities and coupons are deleted (not anonymised). Other people's coupons linked to the deleted activities stay and become unlinked.

## SEND access

Activities carry `send_access`: `none` (default), `welcome` (open to children with SEND and to other children too) or `only` (for children with SEND only). Organisers choose it on the activity form; cards, detail pages and My schedule show a "SEND welcome" or "SEND only" badge. The two filters ("SEND only", "SEND welcome") are independent and can be combined; "SEND welcome" matches only activities marked welcome, since an "only" activity is not open to other children. Before this there was only a seed-data "SEN" tag, which is now `welcome` on the one activity that had it; organiser activities had no SEND data, so existing rows start at `none` (migration 013).

## Outreach script

`scripts/outreach` emails organisers from a CSV (`org_name,email,type` with type `gov` or `business`). Templates (`gov`, `business`, `national_charity`) live in `scripts/outreach/email-templates.ts`; `render()` fills `org_name`, `gov_domain` (from the email domain), `season_line`, `sender_name`, `legal_name`, `postal_address` and throws on any missing variable. Copy `outreach_import.example.csv` to `outreach_import.csv` and set the `OUTREACH_*` variables from `.env.example`.

```bash
npm run outreach -- outreach_import.csv          # dry run: prints 5 rendered emails, writes and sends nothing
npm run outreach -- outreach_import.csv --send   # imports the CSV, then sends up to 20 pending emails, a few seconds apart
npm run outreach -- webhook                      # Resend bounce/complaint webhook and unsubscribe links
```

- Table `outreach_recipients` (created automatically): `id, email (unique, lowercase), type, org_name, status (pending/sent/failed/unsubscribed), sent_at`. Only `pending` rows are sent; re-importing never resets a status.
- Sends use the Resend SDK (no Resend Templates), plain text plus escaped HTML, `Reply-To`, `List-Unsubscribe` and one-click `List-Unsubscribe-Post`. Each send carries an idempotency key per recipient.
- Point a Resend webhook at `POST /webhooks/resend` (events `email.bounced`, `email.complained`); those addresses are set to `failed`. Unsubscribe links set `unsubscribed`.
- Without `DATABASE_URL` the script uses a local PGlite database in `data/outreach-local`, which the webhook process cannot share, so use Postgres for real runs.

## Sample data

Seeded activities and coupons (Cromer Carnival, Greening Wymondham Tree Trail, Saturday Art Club, Junior Football Coaching, Makers Market; two coupons) are demo content with placeholder source links. Replace or remove them in `src/lib/data.ts` before launch.

## Stack

Next.js · TypeScript · Tailwind · shadcn/ui

Brand colours: teal `#167C80`, orange `#F28C5B`.
