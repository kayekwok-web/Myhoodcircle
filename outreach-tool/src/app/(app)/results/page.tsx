import Link from "next/link";
import { ContactRow } from "@/components/ContactRow";
import { CATEGORIES, CATEGORY_LABELS, INCORPORATION_LABELS, INCORPORATION_STATUSES, LIMITS, STATUSES } from "@/lib/constants";
import { listContacts } from "@/lib/contacts";

export const dynamic = "force-dynamic";
export const metadata = { title: "Results" };

type Params = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function ResultsPage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const category = one(sp.category);
  const status = one(sp.status);
  const incorporation = one(sp.incorporation);
  const q = one(sp.q);
  const page = Math.max(1, Number.parseInt(one(sp.page), 10) || 1);
  const { rows, total } = await listContacts({ category, status, incorporation, q, page });
  const pages = Math.max(1, Math.ceil(total / LIMITS.maxContactsPerPage));
  const link = (p: number) => {
    const u = new URLSearchParams();
    if (category) u.set("category", category);
    if (status) u.set("status", status);
    if (incorporation) u.set("incorporation", incorporation);
    if (q) u.set("q", q);
    if (p > 1) u.set("page", String(p));
    const s = u.toString();
    return s ? `/results?${s}` : "/results";
  };

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Results</h1>
        <p>Every contact found or added. Correct the category before sending; edit or delete anything that is wrong.</p>
      </div>

      <form className="card filters" method="get" action="/results">
        <div>
          <label htmlFor="q">Search text</label>
          <input id="q" name="q" type="search" defaultValue={q} placeholder="Name, email, website, notes…" />
        </div>
        <div>
          <label htmlFor="category">Category</label>
          <select id="category" name="category" defaultValue={category}>
            <option value="">All categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={status}>
            <option value="">Any status</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="incorporation">Incorporation</label>
          <select id="incorporation" name="incorporation" defaultValue={incorporation}>
            <option value="">Any incorporation status</option>
            {INCORPORATION_STATUSES.map((i) => (
              <option key={i} value={i}>
                {INCORPORATION_LABELS[i]}
              </option>
            ))}
          </select>
        </div>
        <div className="row">
          <button className="btn btn-primary" type="submit">
            Filter
          </button>
          <Link className="btn" href="/results">
            Clear
          </Link>
        </div>
      </form>

      <div className="notice notice-info small">
        <strong>Why the corporate tick box?</strong> {" "}
        Government bodies and companies can be emailed for business-to-business outreach. Sole traders, partnerships and some unincorporated
        charities count as individuals under PECR, so a private organisation or charity can only be emailed once you have ticked &ldquo;Confirm
        corporate/organisational address&rdquo; for it.
      </div>

      <div className="notice notice-info small">
        <strong>Incorporation status.</strong> Councils and other government bodies, limited companies, registered CIOs and charitable companies can be
        cold-emailed without prior consent (the identity footer and a working opt-out are still required). Sole traders, ordinary partnerships and
        unincorporated groups, including unincorporated charity trusts, need prior consent. The detected status is a hint, not a legal finding, so
        check it here before sending. Unknown counts as unincorporated. This field is for information only and does not change sending yet.
      </div>

      <section className="card">
        <div className="row-between" style={{ marginBottom: 8 }}>
          <strong>{total} contact{total === 1 ? "" : "s"}</strong>
          <span className="muted small">
            Page {page} of {pages}
          </span>
        </div>
        {rows.length === 0 ? (
          <p className="muted">Nothing here yet. Run a search or add a contact manually on the Search page.</p>
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Name / organisation</th>
                  <th>Category</th>
                  <th>Contact</th>
                  <th>Incorporation</th>
                  <th>Source</th>
                  <th>Event</th>
                  <th>Notes</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <ContactRow key={`${c.id}-${c.category}-${c.corporate_confirmed}-${c.status}-${c.contact}-${c.incorporation_status}`} contact={c} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 ? (
          <div className="pager">
            {page > 1 ? (
              <Link className="btn btn-sm" href={link(page - 1)}>
                Previous
              </Link>
            ) : (
              <span />
            )}
            {page < pages ? (
              <Link className="btn btn-sm" href={link(page + 1)}>
                Next
              </Link>
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
