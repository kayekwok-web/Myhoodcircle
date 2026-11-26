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

## Local development

```
env -u DATABASE_URL OUTREACH_LOCAL_DB_DIR=data/local npm run dev
npm run lint && npm run typecheck && npm test
```

Locally the data lives in an embedded Postgres (PGlite) under `data/`. Nothing is ever emailed in dry-run mode.
