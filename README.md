# My Hood Circle (MHC)

Local activity **discovery + filtering + useful location information**.

MHC is not a social network, booking platform, or navigation app. Organiser source sites remain authoritative for full details.

## Phase 1 slice

- Responsive **website-first** layout with a normal header (Home · Activities · Coupons · Post · Saved · Account)
- Home discovery (horizontal / mobile peek carousel) separate from full Activities search
- Filters: When (calendar + AM/PM timeline) · Age (AND logic) · Category · More · Where · keyword search
- Compact Activity cards (keywords/highlights — no long promotional descriptions)
- Activity detail with **multiple map places**, familiar icons, and **Directions** per place
- **Multiple useful links** (website, map, booking, …)
- **Stable activity URL + QR code** (`/activity/[slug]`)
- Coupons, Post (suggest an activity), Saved / Useful, Account (auth pending), organisation management link preview
- Share is a card/detail **action**, not a page
- Feature flags (routes / Muse auto-post off)

## Run locally

```bash
npm install
npm run dev
```

Open [http://127.0.0.1:43123](http://127.0.0.1:43123).

Optional Mapbox token (otherwise mock Norfolk locations are used):

```bash
cp .env.example .env.local
# set NEXT_PUBLIC_MAPBOX_TOKEN=
```

## Demo data

| Activity | Notes |
| --- | --- |
| Cromer Carnival | Many places (parking, parade, toilets, shuttle) |
| Greening Wymondham Tree Trail | 10 trail points, no route ordering |
| Saturday Art Club | Recurring + age pricing rules |
| Junior Football Coaching | Ages 5–10 |

Org management demo link:

`/manage/mhc-mgmt-greening-b91e4d10`

## Stack

Next.js · TypeScript · Tailwind · shadcn/ui

Brand colours: teal `#167C80`, orange `#F28C5B`.

See `docs/INSPECTION.md` for the greenfield architecture notes.
