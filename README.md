# My Hood Circle (MHC)

Browse local activities that people already know about, an ongoing coupon list and Local Buzz good-news stories. Local Buzz is read-only; activities and coupons can be posted from the Post page.

MHC is not a social network, booking platform, or navigation app. Organiser source sites remain authoritative for full details.

## Dec 1 launch scope

- **Activity feed** — search and filter activities (including by organiser); repeating activities show a repeat label. Post an activity (one-time or repeating, optionally attached to one of your coupons) from **Post**; editing is not available
- **Ongoing coupons** — a simple list of local merchant offers with keyword search; expired coupons drop off automatically
- **Post** — two choices: Create an activity (optionally attach one coupon) or Create a coupon (optionally link it to one activity). One activity, one coupon
- **Local Buzz** — read-only list of posted good-news stories, nearest first
- **Account** — Cursor-verified email + MHC password (postcode optional)
- **PWA** — installable; an optional dismissible guide shows the right Add-to-Home-Screen steps for iPhone/iPad Safari, Android and desktop browsers
- Share and Directions on activity cards; maps via Leaflet + OpenStreetMap

Awards and voting (including the Christmas award), likes/Saved, notifications, reports, promo banners and surprise coupons are removed from the app for launch. Their database tables from earlier migrations are left in place and unused.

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

## Sample data

Seeded activities and coupons (Cromer Carnival, Greening Wymondham Tree Trail, Saturday Art Club, Junior Football Coaching, Makers Market; two coupons) are demo content with placeholder source links. Replace or remove them in `src/lib/data.ts` before launch.

## Stack

Next.js · TypeScript · Tailwind · shadcn/ui

Brand colours: teal `#167C80`, orange `#F28C5B`.
