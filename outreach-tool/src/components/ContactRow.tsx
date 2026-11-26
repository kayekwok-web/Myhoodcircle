"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  deleteContactAction,
  setCategoryAction,
  setCorporateAction,
  setIncorporationAction,
  updateContactAction,
  type FormState,
} from "@/app/actions";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  INCORPORATION_EXPLANATION,
  INCORPORATION_LABELS,
  INCORPORATION_SHORT,
  INCORPORATION_STATUSES,
  STATUSES,
  type Incorporation,
} from "@/lib/constants";
import type { Contact } from "@/lib/contacts";

export const CORPORATE_EXPLANATION =
  "Under PECR, government bodies and limited companies can receive business marketing email, but sole traders, partnerships and some unincorporated charities count as individuals and need prior consent. Tick this only when you are satisfied the address belongs to an organisation of the first kind.";

export function IncorporationBadge({ status }: { status: Incorporation }) {
  return (
    <span className={`badge badge-inc-${status}`} title={INCORPORATION_EXPLANATION[status]}>
      {INCORPORATION_SHORT[status]}
    </span>
  );
}

function EditForm({ contact, onDone }: { contact: Contact; onDone: () => void }) {
  const [state, action, pending] = useActionState<FormState, FormData>(async (prev, fd) => {
    const result = await updateContactAction(prev, fd);
    if (result?.ok) onDone();
    return result;
  }, null);
  return (
    <form action={action} className="stack-sm">
      <input type="hidden" name="id" value={contact.id} />
      <div className="grid-3">
        <div>
          <label htmlFor={`c-${contact.id}`}>Category</label>
          <select id={`c-${contact.id}`} name="category" defaultValue={contact.category}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`n-${contact.id}`}>Name or organisation</label>
          <input id={`n-${contact.id}`} name="name" type="text" defaultValue={contact.name} required maxLength={160} />
        </div>
        <div>
          <label htmlFor={`e-${contact.id}`}>Contact (email or social media account name)</label>
          <input id={`e-${contact.id}`} name="contact" type="text" defaultValue={contact.contact} maxLength={200} />
        </div>
        <div>
          <label htmlFor={`s-${contact.id}`}>Source URL</label>
          <input id={`s-${contact.id}`} name="source_url" type="url" defaultValue={contact.source_url} maxLength={500} />
        </div>
        <div>
          <label htmlFor={`v-${contact.id}`}>Event description</label>
          <input id={`v-${contact.id}`} name="event_description" type="text" defaultValue={contact.event_description} maxLength={400} />
        </div>
        <div>
          <label htmlFor={`t-${contact.id}`}>Status</label>
          <select id={`t-${contact.id}`} name="status" defaultValue={contact.status}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={`i-${contact.id}`}>Incorporation</label>
          <select id={`i-${contact.id}`} name="incorporation_status" defaultValue={contact.incorporation_status}>
            {INCORPORATION_STATUSES.map((i) => (
              <option key={i} value={i}>
                {INCORPORATION_LABELS[i]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`g-${contact.id}`}>Incorporation signals</label>
        <input id={`g-${contact.id}`} name="incorporation_signals" type="text" defaultValue={contact.incorporation_signals} maxLength={500} />
        <div className="small muted">{INCORPORATION_EXPLANATION[contact.incorporation_status]} The detected status is a hint, not a legal finding.</div>
      </div>
      <div>
        <label htmlFor={`o-${contact.id}`}>Notes</label>
        <textarea id={`o-${contact.id}`} name="notes" defaultValue={contact.notes} maxLength={1000} style={{ minHeight: 70 }} />
      </div>
      <label className="check">
        <input type="checkbox" name="corporate_confirmed" defaultChecked={contact.corporate_confirmed} />
        <span>
          Confirm corporate or organisational address
          <span className="hint" style={{ display: "block", fontWeight: 400 }}>
            {CORPORATE_EXPLANATION}
          </span>
        </span>
      </label>
      <div className="row">
        <button className="btn btn-primary btn-sm" type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </button>
        <button className="btn btn-sm" type="button" onClick={onDone}>
          Cancel
        </button>
        {state && !state.ok ? (
          <span role="alert" className="small" style={{ color: "var(--danger)" }}>
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}

export function ContactRow({ contact }: { contact: Contact }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const run = (fn: () => Promise<{ ok: boolean; error?: string }>) =>
    start(async () => {
      const r = await fn();
      setError(r.ok ? "" : (r.error ?? "Failed"));
      if (r.ok) router.refresh();
    });

  const isEmail = contact.category !== "social" && contact.contact.includes("@");
  return (
    <>
      <tr className="data-row">
        <td data-label="Name / organisation" className="name-cell">
          {contact.name}
          <div className="small muted" style={{ fontWeight: 400 }}>
            {new Date(contact.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
          </div>
        </td>
        <td data-label="Category">
          <label className="sr-only" htmlFor={`cat-${contact.id}`}>
            Category for {contact.name}
          </label>
          <select
            id={`cat-${contact.id}`}
            value={contact.category}
            disabled={pending}
            onChange={(e) => run(() => setCategoryAction(contact.id, e.target.value))}
            style={{ minWidth: 200 }}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </td>
        <td data-label="Contact" className="email-cell">
          {contact.contact || <span className="muted">None found</span>}
          {contact.category === "organisation" && isEmail ? (
            <label className="check small" style={{ marginTop: 6 }}>
              <input
                type="checkbox"
                checked={contact.corporate_confirmed}
                disabled={pending}
                onChange={(e) => run(() => setCorporateAction(contact.id, e.target.checked))}
              />
              <span title={CORPORATE_EXPLANATION}>Confirm corporate/organisational address</span>
            </label>
          ) : null}
          {contact.category === "social" ? <div className="small muted">Never emailed</div> : null}
        </td>
        <td data-label="Incorporation" className="inc-cell small">
          {contact.category === "social" ? (
            <span className="muted">Not applicable</span>
          ) : (
            <>
              <IncorporationBadge status={contact.incorporation_status} />
              {contact.incorporation_status === "unknown" ? <div className="muted">Treated as unincorporated</div> : null}
              {contact.incorporation_signals ? <div className="clamp muted" title={contact.incorporation_signals}>{contact.incorporation_signals}</div> : null}
              <label className="sr-only" htmlFor={`inc-${contact.id}`}>
                Incorporation for {contact.name}
              </label>
              <select
                id={`inc-${contact.id}`}
                value={contact.incorporation_status}
                disabled={pending}
                onChange={(e) => run(() => setIncorporationAction(contact.id, e.target.value))}
                className="inc-select"
              >
                {INCORPORATION_STATUSES.map((i) => (
                  <option key={i} value={i}>
                    {INCORPORATION_SHORT[i]}
                  </option>
                ))}
              </select>
            </>
          )}
        </td>
        <td data-label="Source" className="url small">
          {contact.source_url ? (
            <a href={contact.source_url} target="_blank" rel="noopener noreferrer nofollow">
              {contact.source_url.replace(/^https?:\/\//, "").slice(0, 60)}
            </a>
          ) : (
            <span className="muted">None</span>
          )}
        </td>
        <td data-label="Event" className="small">
          <div className="clamp">{contact.event_description || <span className="muted">None</span>}</div>
        </td>
        <td data-label="Notes" className="small">
          <div className="clamp">{contact.notes || <span className="muted">None</span>}</div>
        </td>
        <td data-label="Status">
          <span className={`badge badge-${contact.status}`}>{contact.status}</span>
        </td>
        <td data-label="Actions">
          <div className="cell-actions">
            <button className="btn btn-sm" type="button" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
              {editing ? "Close" : "Edit"}
            </button>
            {confirmDelete ? (
              <>
                <button className="btn btn-sm btn-solid-danger" type="button" disabled={pending} onClick={() => run(() => deleteContactAction(contact.id))}>
                  Confirm delete
                </button>
                <button className="btn btn-sm" type="button" onClick={() => setConfirmDelete(false)}>
                  Keep
                </button>
              </>
            ) : (
              <button className="btn btn-sm btn-danger" type="button" onClick={() => setConfirmDelete(true)}>
                Delete
              </button>
            )}
          </div>
          {error ? (
            <div role="alert" className="small" style={{ color: "var(--danger)", marginTop: 4 }}>
              {error}
            </div>
          ) : null}
        </td>
      </tr>
      {editing ? (
        <tr className="edit-row">
          <td colSpan={8}>
            <EditForm contact={contact} onDone={() => { setEditing(false); router.refresh(); }} />
          </td>
        </tr>
      ) : null}
    </>
  );
}

