# MHC inspection report (greenfield)

## Current architecture

Empty repository at start. Scaffolded as:

- **Next.js App Router** (TypeScript) + Tailwind CSS + shadcn/ui
- In-memory seed data (no database yet)
- Client filters + `localStorage` saved activities (zustand persist)
- Feature flags in `src/lib/feature-flags.ts`

## Existing relevant components

None prior to this build. New surface:

| Area | Location |
| --- | --- |
| Home discovery | `src/app/page.tsx`, `src/components/home/HomeDiscovery.tsx` |
| Activity detail | `src/app/activity/[id]/page.tsx` |
| Filters | `src/components/filters/FilterBar.tsx` |
| Places / Directions | `src/components/activity/PlaceList.tsx` |
| Useful links | `src/components/activity/UsefulLinks.tsx` |
| Stable QR | `src/components/activity/ActivityQr.tsx` |
| Org management link | `src/app/manage/[token]/page.tsx` |

## Existing database / schema

None. Phase 1 uses typed TypeScript models in `src/lib/types.ts` and seed data in `src/lib/data.ts`.

Recommended future tables (extensible, not built yet):

- `organisations`, `organisation_members`, `organisation_management_links`
- `categories`
- `activities`, `activity_places`, `activity_links`, `age_rules`
- `occurrences`, `recurrence_rules`, `recurrence_exceptions`
- `saved_activities` (or keep client-side until accounts)
- `coupons`, `merchant_wallets` (Stripe references only)

## What can be reused

N/A (greenfield). Brand master logo assets were **not** present in the repo; a temporary SVG wordmark is used until approved MHC assets are added under `public/brand/`.

## What needs changing later

- Persist seed models to a real DB
- Mapbox geocoding when `NEXT_PUBLIC_MAPBOX_TOKEN` is set
- Auth (Google / Apple / email+password) for commercial + “Add to my account”
- Annual review email templates (transactional only)
- Muse draft workflow (never auto-publish)
- Stripe wallet for coupons

## New models required for Phase 1 architecture

Already encoded in TypeScript:

1. **Activity → multiple Places** (type, lat/lng, Directions)
2. **Activity → multiple Useful Links** (typed labels)
3. **Activity → stable slug URL + QR** (`/activity/[slug]`)

Intentionally **not** built: routes, trail ordering, turn-by-turn, Muse auto-publish.

## Important technical decisions

- Age multi-select uses **AND** logic (`src/lib/filters.ts`)
- Location results sort nearest-first; no radius selector
- Directions open external maps apps (no in-app navigation)
- Map markers use familiar icon conventions, not an MHC colour legend
- Secrets only via env vars (never hard-coded tokens)
