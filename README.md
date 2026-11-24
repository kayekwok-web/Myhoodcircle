# My Hood Circle (MHC)

Local activity **discovery + filtering + useful location information**.

MHC is not a social network, booking platform, or navigation app. Organiser source sites remain authoritative for full details.

## Phase 1 slice

- Responsive **website-first** layout with a normal header (Home · Activities · Coupons · Post · Saved · Account)
- **PWA** install support (manifest + service worker; optional Home Screen guide)
- Home: promotional banners · Activities Near You · Coupons Near You (horizontal carousels on mobile)
- Full-screen **Filter** screens (activity filters separate from coupon filters)
- Compact Activity cards; detail pages keep info on MHC and open sources in an in-app viewer when possible
- **Stable activity URL + QR code** (`/activity/[slug]`)
- Coupons, Post, Saved / Useful
- **Account**: Cursor-verified email + MHC password (postcode optional); anyone can create activities
- **Create activity**: choose personal name or business identity (home/small or company), then multi-pin map
- **Maps**: Leaflet + OpenStreetMap multi-pin editor on create; pins + Directions / Open maps on activity detail
- Share is a card/detail **action**, not a page
- Feature flags (routes / Muse auto-post off)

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

Create flow: Account → Continue → Create an activity → choose personal or business identity → drop pins → publish.

## Demo data

| Activity | Notes |
| --- | --- |
| Cromer Carnival | Many places (parking, parade, toilets, shuttle) |
| Greening Wymondham Tree Trail | 10 trail points, no route ordering |
| Saturday Art Club | Recurring + age pricing rules |
| Junior Football Coaching | Ages 5–10 |

Organisation management links use secret tokens from environment variables
(`MHC_MGMT_TOKEN_*`). They are not shipped in the public demo seed data.

## Stack

Next.js · TypeScript · Tailwind · shadcn/ui

Brand colours: teal `#167C80`, orange `#F28C5B`.

See `docs/INSPECTION.md` for the greenfield architecture notes.
