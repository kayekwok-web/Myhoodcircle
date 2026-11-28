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

## Contact list upload

On a campaign tab, in the Recipients card above the list, "Add recipients from a file" takes a CSV or Excel (`.xlsx`) file.

- Columns (first row): `name`, `email` and `category` are required. `website`, `event` and `notes` are optional. Matching ignores case and spacing, and common alternatives such as `organisation` for name work.
- Category values that count: government department (also `government`, `gov`, `council`, `local authority`, `public body`), and private organisation or charity (also `organisation`, `charity`, `private`, `company`). Social media values are recognised and never emailed. Anything else is not guessed.
- The file is read in the browser tab only. Nothing from the file is stored except the rows you tick, which are saved as ordinary contacts. Files over 2 MB or 500 rows are refused. Old `.xls` files are not supported; save as `.xlsx` or CSV.
- Rows with an empty or unrecognised category, social media rows, rows without an email or name, and repeated emails in the file are skipped, and each reason is shown with a count.
- "Category to add" filters the rows (ticked by default, untick any you do not want). It starts on the current campaign's group. Choosing the other group offers "Continue in <campaign>", which opens the campaign for that group with the file still in memory. If several campaigns share a group, "Send these with campaign" lets you pick one; the default is the campaign you are on, then the first.
- "Add N to recipients" saves the ticked rows with the same validation, incorporation detection and duplicate rule as adding a contact by hand (an existing contact is left unchanged and is selected as is), then selects them in the list. Private organisation addresses still need the per-address corporate confirmation before they can be emailed.
- "Review and send…" then shows a "Review the email as it will reach" picker. It shows the email with each recipient's name filled in, before you confirm and queue.
