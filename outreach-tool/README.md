# My Hood Circle outreach tool

Private back-office app for the owner (kayekwok@gmail.com). Separate from the public site.

## Secrets (set in the dashboard, never committed)

| Name | Purpose |
| --- | --- |
| `OUTREACH_SEARCH_API_KEY` | Search provider key. With `OUTREACH_SEARCH_ENGINE_ID` it uses Google Programmable Search; alone it uses Brave Search. |
| `OUTREACH_SEARCH_ENGINE_ID` | Google Programmable Search engine id. |
| `OUTREACH_EMAIL_API_KEY` | Resend API key. Without it the tool stays in dry-run. |
| `OUTREACH_FROM_ADDRESS` | Verified sender address, for example `My Hood Circle <hello@example.org>`. |
| `OUTREACH_PUBLIC_BASE_URL` | Public base URL that serves `/unsubscribe/<token>` and `/api/unsubscribe/<token>`. Live sending is refused without it. |

Optional: `OUTREACH_TOKEN_SECRET` (otherwise a random signing secret is stored in the database), `OUTREACH_MAX_PER_RUN`, `OUTREACH_MAX_PER_DAY`.

`OUTREACH_SEND_GAP_SECONDS` sets the pause between live emails (whole seconds, 1 to 300, default 6, about 10 a minute). Live runs send one email at a time with this gap; dry-runs are not slowed. Keep the Campaigns tab open while a run is going.

## Local development

```
env -u DATABASE_URL OUTREACH_LOCAL_DB_DIR=data/local npm run dev
npm run lint && npm run typecheck && npm test
```

Locally the data lives in an embedded Postgres (PGlite) under `data/`. Nothing is ever emailed in dry-run mode.

## Campaigns

Campaigns live in the database. On the Campaigns page you can rename a campaign, edit its description, change who it is for (government department or private organisation or charity), and add more with "+ New campaign" (up to 26). Each campaign can only email contacts in its own target group, and government campaigns still refuse the coupon offer. A campaign's target group cannot be changed while it has emails waiting in the send queue. Campaigns cannot be deleted yet.

## Next up: contact list upload

Planned, not built yet. It follows the campaign customization work.

- Upload a contact list as a CSV file. The tool reads a category column from the file.
- The user can filter the uploaded rows by category, for example only government department rows, or only private organisation rows.
- Each filtered set is queued to its matching campaign. The match follows whatever campaigns exist, using each campaign's target group, so renamed and newly added campaigns work without changes.
- Open questions for when it is built: what to do when several campaigns share a target group (ask which one), and how to treat rows with an unrecognised or empty category (skip and report them).
- Uploaded rows must go through the same rules as everything else: duplicate merging, suppression, the corporate-address confirmation, and the per-run and daily caps. Social media rows are never emailed.
