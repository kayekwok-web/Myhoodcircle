import { readFile } from "node:fs/promises";
import { MAX_PER_RUN, loadConfig } from "./config.ts";
import { ensureSchema, openDb } from "./db.ts";
import { parseRecipients } from "./recipients.ts";
import {
  dryRun,
  existingStatuses,
  importRecipients,
  resendMailer,
  sendBatch,
  type Recipient,
} from "./send.ts";
import { startWebhookServer } from "./webhook.ts";

const USAGE = `Usage:
  npm run outreach -- [csv]                 Dry run: print 5 rendered emails, write nothing
  npm run outreach -- [csv] --send          Import the CSV, then send up to ${MAX_PER_RUN} pending emails
  npm run outreach -- webhook               Serve Resend bounce/complaint webhooks and unsubscribe links

Default csv: outreach_import.csv. Optional: --limit <1-${MAX_PER_RUN}>.`;

async function main(argv: string[]) {
  const args = argv.filter((a) => a !== "--");
  if (args.includes("--help")) return console.log(USAGE);
  if (args[0] === "webhook") return runWebhook();

  const send = args.includes("--send");
  const limitAt = args.indexOf("--limit");
  const limit = limitAt >= 0 ? Number(args[limitAt + 1]) : MAX_PER_RUN;
  if (!Number.isInteger(limit) || limit < 1 || limit > MAX_PER_RUN) {
    throw new Error(`--limit must be a whole number from 1 to ${MAX_PER_RUN}.`);
  }
  const csvPath =
    args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--limit") ?? "outreach_import.csv";
  const config = loadConfig();
  const parsed = parseRecipients(await readFile(csvPath, "utf8"));
  for (const r of parsed.rejected) console.log(`skipped line ${r.line}: ${r.reason}`);
  console.log(
    `${parsed.rows.length} valid recipients, ${parsed.duplicates} duplicates, ${parsed.rejected.length} rejected.`,
  );

  if (!send) return previewOnly(parsed.rows, limit, config);

  const apiKey = (process.env.RESEND_API_KEY ?? "").trim();
  if (apiKey === "") throw new Error("Set RESEND_API_KEY to send.");
  const db = await openDb();
  try {
    await ensureSchema(db);
    const added = await importRecipients(db, parsed.rows);
    console.log(`Imported ${added} new recipients.`);
    const summary = await sendBatch(db, resendMailer(apiKey), config, {
      limit,
      log: console.log,
    });
    console.log(`Done: ${summary.sent} sent, ${summary.failed} failed, ${summary.skipped} skipped.`);
  } finally {
    await db.close();
  }
}

async function previewOnly(
  rows: Recipient[],
  limit: number,
  config: ReturnType<typeof loadConfig>,
) {
  let candidates = rows;
  if ((process.env.DATABASE_URL ?? "").trim() !== "") {
    const db = await openDb();
    try {
      const known = await existingStatuses(db, rows.map((r) => r.email)).catch(() => new Map());
      candidates = rows.filter((r) => (known.get(r.email) ?? "pending") === "pending");
    } finally {
      await db.close();
    }
  }
  const batch = candidates.slice(0, limit);
  console.log(dryRun(batch, config).join("\n\n"));
  console.log(
    `\nDRY RUN: ${batch.length} would be sent this run. Nothing was written or sent. Add --send to send.`,
  );
}

async function runWebhook() {
  const unsubscribeSecret = (process.env.OUTREACH_UNSUBSCRIBE_SECRET ?? "").trim();
  const webhookSecret = (process.env.RESEND_WEBHOOK_SECRET ?? "").trim();
  if (unsubscribeSecret === "" || webhookSecret === "") {
    throw new Error("Set OUTREACH_UNSUBSCRIBE_SECRET and RESEND_WEBHOOK_SECRET.");
  }
  const db = await openDb();
  await ensureSchema(db);
  const port = Number(process.env.OUTREACH_WEBHOOK_PORT ?? 43124);
  startWebhookServer({ db, webhookSecret, unsubscribeSecret, port });
  console.log(`Webhook server on http://127.0.0.1:${port}  (POST /webhooks/resend, /unsubscribe/<token>)`);
}

main(process.argv.slice(2)).catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
