import { sql } from "@/lib/db";
import { capStatus } from "@/lib/sending";
import { getMailConfig } from "@/lib/mail-provider";

export const dynamic = "force-dynamic";
export const metadata = { title: "Send log" };

type LogRow = {
  id: string;
  recipient: string;
  campaign: string;
  kind: string;
  mode: string;
  result: string;
  detail: string;
  preview: string;
  created_at: string;
};

export default async function LogPage() {
  const rows = await sql<LogRow>(`select l.*, coalesce(c.name, 'Campaign ' || l.campaign) as campaign
     from send_log l left join campaigns c on c.key = l.campaign order by l.id desc limit 200`);
  const config = getMailConfig();
  const caps = await capStatus(config.mode);
  return (
    <div className="stack">
      <div className="page-head">
        <h1>Send log</h1>
        <p>
          Every send attempt: recipient, campaign, time and result. Today ({config.mode}): {caps.sentToday} of {caps.perDay} used.
        </p>
      </div>
      <section className="card">
        {rows.length === 0 ? (
          <p className="muted">Nothing has been sent yet.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Recipient</th>
                  <th>Campaign</th>
                  <th>Mode</th>
                  <th>Result</th>
                  <th>Detail</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr className="data-row" key={r.id}>
                    <td data-label="Time" className="small">
                      {new Date(r.created_at).toLocaleString("en-GB", { timeZone: "Europe/London", dateStyle: "medium", timeStyle: "short" })}
                    </td>
                    <td data-label="Recipient" className="email-cell">
                      {r.recipient}
                    </td>
                    <td data-label="Campaign">
                      {r.campaign}
                      {r.kind === "test" ? " (test)" : ""}
                    </td>
                    <td data-label="Mode">
                      <span className={r.mode === "live" ? "badge badge-bounced" : "badge badge-unsubscribed"}>{r.mode}</span>
                    </td>
                    <td data-label="Result">
                      <span className={r.result === "sent" ? "badge badge-emailed" : r.result === "failed" || r.result === "blocked" ? "badge badge-bounced" : "badge"}>
                        {r.result}
                      </span>
                    </td>
                    <td data-label="Detail" className="small">
                      {r.detail}
                      {r.preview ? (
                        <details className="disclosure">
                          <summary>What would have been sent</summary>
                          <pre className="mono">{r.preview}</pre>
                        </details>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
