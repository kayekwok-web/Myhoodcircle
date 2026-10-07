# MHC inspection report

Date: 2026-10-07  
Scope: full Cursor Build Instructions (33 points) vs current repo  
Policy: inspect first; no large rewrite; protect Activity → Places / Links / QR

---

## 1. Current architecture

| Layer | Status |
| --- | --- |
| Framework | Next.js App Router + TypeScript + Tailwind + shadcn/ui |
| Data | In-memory seed in `src/lib/data.ts` (no DB yet) |
| Domain types | `src/lib/types.ts` — Activity, Place[], UsefulLink[], Occurrence, RecurrencePattern, AgeRule, Category, Organisation |
| Discovery UI | Home + Activities via `HomeDiscovery` + collapsing filter sheets |
| Persistence (client) | Saved activities in `localStorage` (zustand) |
| Secrets | `.env.example` — `NEXT_PUBLIC_MAPBOX_TOKEN` (mock geocoder when unset) |
| Feature flags | `src/lib/feature-flags.ts` — BOOST / MUSE_AUTO_POST / ADVANCED_PRICE_SEARCH / **ROUTE** all `false` |

Primary routes:

- `/` Home discovery  
- `/activities`  
- `/activity/[id|slug]` stable Activity URL + QR  
- `/coupons`  
- `/share` Suggest an Activity  
- `/saved`  
- `/manage/[token]` org management-link preview  

---

## 2. Existing relevant components (reuse)

| Concern | Path | Reuse? |
| --- | --- | --- |
| Activity cards (compact, keywords, save/share) | `components/activity/ActivityCard.tsx` | Yes |
| Multi-place list + Directions | `components/activity/PlaceList.tsx` | Yes — core pillar |
| Familiar place icons | `lib/place-icons.tsx` | Yes (parking = blue **P**) |
| Useful links by purpose | `components/activity/UsefulLinks.tsx` | Yes — core pillar |
| Stable QR + copy link | `components/activity/ActivityQr.tsx` | Yes — core pillar |
| Filters (When/Age/Category/More/Where/Search) | `components/filters/FilterBar.tsx` | Yes |
| Age AND matching | `lib/filters.ts` → `activityMatchesAges` | Yes |
| Recurrence sentence formatting | `lib/recurrence.ts` | Yes (display + default end date helper) |
| Org management link surface | `app/manage/[token]/page.tsx` | Partial (preview only) |
| Brand logo masters | *(missing from repo)* | Temporary SVG wordmark only — replace when assets supplied |

**No legacy “long Description / single location / Personal–Organisation 1–5 identity” model found.** Greenfield build already follows the new product concept.

---

## 3. Existing database / schema

**None.** Extensible TypeScript models stand in for tables.

Recommended future tables (do not invent product fields beyond the brief):

```
organisations
organisation_members
organisation_management_links  -- unique, revocable, auditable tokens
categories                     -- editable, not hard-coded in UI
activities
activity_places                -- 1:N  ★ pillar
activity_links                 -- 1:N  ★ pillar
age_rules
occurrences
recurrence_rules               -- one active pattern
recurrence_exceptions
saved_activities               -- or keep client until accounts
coupons / merchant_wallets     -- Stripe refs only; no card storage
```

Stable public URL stays `/activity/[slug]` (QR targets MHC, never temporary source URLs).

---

## 4. Three architectural decisions — status

| Decision | Status | Evidence |
| --- | --- | --- |
| ① Activity → Multiple Places | **Done (seed + UI)** | Cromer Carnival: 9 places; Tree Trail: 10 places; each has Directions → external maps |
| ② Activity → Multiple Useful Links | **Done (seed + UI)** | Typed links: event website / map / booking / more info |
| ③ Activity → Stable QR | **Done** | `/activity/[slug]` + `ActivityQr` (QRCodeSVG) + Copy Activity Link |
| Route system | **Correctly absent** | `ROUTE_FEATURE_ENABLED=false`; no trail order / next-point / polyline UI |

Verified age AND example: selecting ages **3 + 5** matches Saturday Art Club (3–8), excludes Junior Football (5–10).

---

## 5. Spec compliance matrix (brief §§)

| § | Topic | Status | Notes |
| --- | --- | --- | --- |
| 1 | Discovery philosophy | OK | Concise UI; source remains authoritative |
| 2 | Activity terminology | OK | Activity + Occurrence + recurrence (+ exceptions field) |
| 3 | No long descriptions | OK | No `description` field; keywords/highlights only |
| 4 | Compact cards | OK | Name, when, age, repeat, keywords, location+distance, source, save, share |
| 5–7 | Multi places + icons + Directions | OK | Familiar icons; external navigation |
| 8–9 | No routes / Tree Trail | OK | 10 points; no “next tree” distance |
| 10 | Multi useful links | OK (read) | Organiser “+ Add another link” editor not built yet |
| 11 | Stable QR | OK | |
| 12 | Location search | Partial | Mock Norfolk locations; Mapbox wired via env when token present (not live API client yet) |
| 13–14 | Age filter + pricing rules | OK | AND logic; explicit ageRules; no free⇒admitted inference |
| 15 | More filters + suitableFor text | OK | |
| 16 | Categories data-driven | Partial | Seed array in `data.ts` (not hard-coded in components); no DB admin yet |
| 17–19 | Recurrence patterns / ends / exceptions | Partial | Model + display + `defaultRecurrenceEndDate()`; organiser sentence UI not built |
| 20–21 | Annual review email / email policy | Gap | Manage-page preview exists; no email HTML/send yet (policy documented) |
| 22–24 | Org model + management link + Add to account | Partial | Org + token link preview; real auth (Google/Apple/email) not built |
| 25–26 | Muse never auto-publish | OK (flags) | `MUSE_AUTO_POST_ENABLED=false`; no publish path for Muse |
| 27 | Coupons | Partial | Browse UI for ongoing/surprise; no Stripe wallet |
| 28–29 | Design / brand assets | Partial | Teal/orange light mobile UI; **master logo assets absent** — temp wordmark only |
| 30 | Nav + filters | OK | Bottom nav; filter chips collapse into sheets |
| 31 | Suggest activity | OK | Name + optional source URL; no pretend-organiser posting |
| 32 | Feature flags | OK | |
| 33 | Modular / secrets / a11y | OK baseline | Keep extending; no rewrite needed |

---

## 6. What can be reused (do not rebuild)

- Entire Activity domain model (`places[]`, `links[]`, slug, recurrence, ageRules)
- Discovery + filter pipeline
- PlaceList / UsefulLinks / ActivityQr
- Seed demos: Cromer Carnival, Tree Trail, Saturday Art Club

---

## 7. What needs changing later (not a rewrite)

Priority order if continuing Phase 1:

1. Drop in **approved MHC brand assets** under `public/brand/` (replace temp wordmark)  
2. Mapbox geocoding client behind `NEXT_PUBLIC_MAPBOX_TOKEN`  
3. Persist models to DB (categories editable)  
4. Organiser editors: places, “+ Add another link”, 3 recurrence sentence patterns + Ends date  
5. Management-link confirm/edit/archive actions + annual review **email** HTML (transactional)  
6. Auth for commercial / “Add to my account” / coupon wallet (Stripe)  

**Out of scope / do not build:** routes, Muse auto-publish, social likes, booking engine, poster designer, radius selector, marketing email blasts.

---

## 8. Conflicts found & small fixes applied during inspection

| Conflict | Action |
| --- | --- |
| Toilet place used non-familiar “users” icon | Switched to Lucide `Toilet` |
| Activity page exposed unfinished route messaging | Removed user-facing note (flag stays off) |
| No master logo in repo | Documented; temp wordmark kept — **not** inventing hand-drawn hoop |

---

## 9. Technical decisions to keep

1. **Places / Links / QR first-class on Activity** — never collapse to single venue/URL  
2. **Age multi-select = AND**  
3. **Directions = external maps only**  
4. **Icons communicate place type** — brand colours for chrome, not map legend  
5. **No Activity long-form description** in discovery surfaces  
6. **Feature-flag unfinished work**; do not show it to users  

---

## Verdict

No large rewrite required. The three architectural pillars are already in place and aligned with the brief. Next work should be incremental (assets, Mapbox, persistence, organiser/email/auth), not a second scaffold.
