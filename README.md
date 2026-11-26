# My Hood Circle (MHC)

Search and post local activities that people already know about, plus an ongoing coupon list.

MHC is not a social network, booking platform, or navigation app. Organiser source sites remain authoritative for full details.

## Dec 1 launch scope

- **Activity feed** — search and filter activities; organisers sign in and post their own activity (name, times, age, price, description, source link, map pins) and can edit it later
- **Ongoing coupons** — a simple list of local merchant offers with keyword search; expired coupons drop off automatically
- **Account** — Cursor-verified email + MHC password (postcode optional); needed only to post
- **PWA** — installable; an optional dismissible guide shows the right Add-to-Home-Screen steps for iPhone/iPad Safari, Android and desktop browsers
- Share and Directions on activity cards; maps via Leaflet + OpenStreetMap

Local Buzz, awards, likes/Saved, notifications, reports, promo banners and surprise coupons are removed from the app for launch. Their database tables from earlier migrations are left in place and unused.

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
```

Post flow: Account → Post → choose personal or business identity → details → drop pins → publish.

## Sample data

Seeded activities and coupons (Cromer Carnival, Greening Wymondham Tree Trail, Saturday Art Club, Junior Football Coaching, Makers Market; two coupons) are demo content with placeholder source links. Replace or remove them in `src/lib/data.ts` before real organisers go live.

## Stack

Next.js · TypeScript · Tailwind · shadcn/ui

Brand colours: teal `#167C80`, orange `#F28C5B`.
