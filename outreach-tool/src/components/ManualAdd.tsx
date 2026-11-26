"use client";

import { useActionState, useState } from "react";
import { addContactAction, type FormState } from "@/app/actions";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/constants";

export function ManualAdd() {
  const [category, setCategory] = useState<Category>("organisation");
  const [state, action, pending] = useActionState<FormState, FormData>(async (previous, formData) => {
    const result = await addContactAction(previous, formData);
    if (result?.ok) setCategory("organisation");
    return result;
  }, null);

  return (
    <form
      action={action}
      className="stack-sm"
    >
      <div className="grid-2">
        <div>
          <label htmlFor="ma-category">Category</label>
          <select id="ma-category" name="category" defaultValue="organisation" onChange={(e) => setCategory(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ma-name">Name or organisation</label>
          <input id="ma-name" name="name" type="text" required maxLength={160} />
        </div>
        <div>
          <label htmlFor="ma-contact">{category === "social" ? "Social media account name" : "Contact email"}</label>
          <input
            id="ma-contact"
            name="contact"
            type="text"
            maxLength={200}
            placeholder={category === "social" ? "Facebook: @accountname" : "info@organisation.org.uk"}
          />
          <p className="hint">
            {category === "social"
              ? "Account name only. Social media individuals are never emailed."
              : "Only a role or organisation address printed on their own or an official page. Leave blank if you only have a website."}
          </p>
        </div>
        <div>
          <label htmlFor="ma-source">Source URL</label>
          <input id="ma-source" name="source_url" type="url" maxLength={500} placeholder="https://" />
        </div>
        <div>
          <label htmlFor="ma-event">Event description (optional)</label>
          <input id="ma-event" name="event_description" type="text" maxLength={400} />
        </div>
        <div>
          <label htmlFor="ma-notes">Notes (optional)</label>
          <input id="ma-notes" name="notes" type="text" maxLength={1000} />
        </div>
      </div>
      <div className="row">
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Adding…" : "Add contact"}
        </button>
        {state ? (
          <span role="status" className="small" style={{ color: state.ok ? "var(--ok)" : "var(--danger)" }}>
            {state.message}
          </span>
        ) : null}
      </div>
    </form>
  );
}
