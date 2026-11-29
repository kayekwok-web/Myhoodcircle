import { createServer, type IncomingMessage, type Server } from "node:http";
import { Resend } from "resend";
import type { Db } from "./db.ts";
import { escapeHtml } from "./email-templates.ts";
import { normaliseEmail } from "./recipients.ts";
import { verifyUnsubscribeToken } from "./unsubscribe.ts";

export const FAILURE_EVENTS = new Set(["email.bounced", "email.complained"]);

export async function markFailed(db: Db, emails: string[]): Promise<number> {
  let changed = 0;
  for (const email of emails) {
    const rows = await db.query(
      `update outreach_recipients set status = 'failed'
       where email = $1 and status <> 'unsubscribed' and status <> 'failed' returning id`,
      [normaliseEmail(email)],
    );
    changed += rows.length;
  }
  return changed;
}

export async function markUnsubscribed(db: Db, email: string): Promise<void> {
  await db.query(
    "update outreach_recipients set status = 'unsubscribed' where email = $1",
    [normaliseEmail(email)],
  );
}

export async function handleResendEvent(
  db: Db,
  event: { type: string; data?: { to?: string[] } },
): Promise<number> {
  if (!FAILURE_EVENTS.has(event.type)) return 0;
  return markFailed(db, event.data?.to ?? []);
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > 1_000_000) {
        reject(new Error("Body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export function startWebhookServer(options: {
  db: Db;
  webhookSecret: string;
  unsubscribeSecret: string;
  port: number;
  host?: string;
}): Server {
  const resend = new Resend("re_webhook_verify_only");
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://localhost");
    const send = (status: number, body: string, type = "text/plain") => {
      res.writeHead(status, { "content-type": `${type}; charset=utf-8` });
      res.end(body);
    };
    try {
      if (req.method === "POST" && url.pathname === "/webhooks/resend") {
        const payload = await readBody(req);
        const header = (name: string) => {
          const value = req.headers[name];
          return Array.isArray(value) ? value[0] : (value ?? "");
        };
        const headers = {
          id: header("svix-id"),
          timestamp: header("svix-timestamp"),
          signature: header("svix-signature"),
        };
        let event: ReturnType<typeof resend.webhooks.verify>;
        try {
          event = resend.webhooks.verify({ payload, headers, webhookSecret: options.webhookSecret });
        } catch {
          return send(400, "Invalid signature");
        }
        await handleResendEvent(options.db, event as { type: string; data?: { to?: string[] } });
        return send(200, "ok");
      }
      const match = /^\/unsubscribe\/([^/]+)$/.exec(url.pathname);
      if (match) {
        const email = verifyUnsubscribeToken(match[1], options.unsubscribeSecret);
        if (!email) return send(404, "This unsubscribe link is not valid.");
        if (req.method === "POST") {
          await markUnsubscribed(options.db, email);
          return send(
            200,
            "<p>You have been unsubscribed and will not be emailed again.</p>",
            "text/html",
          );
        }
        if (req.method === "GET") {
          return send(
            200,
            `<form method="post"><p>Unsubscribe ${escapeHtml(email)} from My Hood Circle emails?</p><button type="submit">Unsubscribe</button></form>`,
            "text/html",
          );
        }
      }
      return send(404, "Not found");
    } catch {
      return send(500, "Something went wrong");
    }
  });
  server.listen(options.port, options.host ?? "127.0.0.1");
  return server;
}
