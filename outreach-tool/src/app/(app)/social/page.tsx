import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { listContacts } from "@/lib/contacts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Social media" };

export default async function SocialPage() {
  const { rows, total } = await listContacts({ onlySocial: true });
  return (
    <div className="stack">
      <div className="page-head">
        <h1>Social media individuals</h1>
        <p>Handle these manually on the social media platform itself.</p>
      </div>
      <div className="notice notice-warn">
        <strong>These people are never emailed.</strong> Emailing individuals without consent is not allowed under UK law (PECR), so this category is
        excluded from every campaign, in the screen and on the server. Copy the account name, then contact them through the social media site. Pages
        were not opened by this tool: names come from the web address and search snippet only.
      </div>
      <section className="card">
        <strong>
          {total} account{total === 1 ? "" : "s"}
        </strong>
        {rows.length === 0 ? (
          <p className="muted" style={{ marginTop: 8 }}>
            None yet. Social media results appear here after a search.
          </p>
        ) : (
          <div className="stack-sm" style={{ marginTop: 12 }}>
            {rows.map((c) => (
              <article key={c.id} className="found-item">
                <div className="row-between">
                  <div>
                    <strong>{c.name}</strong>
                    <div className="email-cell">{c.contact || "No account name"}</div>
                  </div>
                  <div className="row">
                    <CopyButton value={c.contact || c.name} label="Copy name" />
                    <Link className="btn btn-sm" href={`/results?category=social&q=${encodeURIComponent(c.name)}`}>
                      Edit
                    </Link>
                  </div>
                </div>
                {c.event_description ? <div className="small">Event: {c.event_description}</div> : null}
                {c.source_url ? (
                  <div className="small url">
                    Source:{" "}
                    <a href={c.source_url} target="_blank" rel="noopener noreferrer nofollow">
                      {c.source_url}
                    </a>
                  </div>
                ) : null}
                {c.notes ? <div className="small muted">{c.notes}</div> : null}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
