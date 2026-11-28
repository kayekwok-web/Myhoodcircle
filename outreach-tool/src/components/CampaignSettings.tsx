"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { createCampaignAction, updateCampaignAction } from "@/app/actions";
import { CATEGORY_LABELS, TARGET_CATEGORIES, type TargetCategory } from "@/lib/constants";

type Props =
  | { mode: "create" }
  | { mode: "edit"; campaignKey: string; name: string; description: string; category: TargetCategory };

type Notice = { kind: "ok" | "error"; text: string } | null;

export function CampaignSettings(p: Props) {
  const router = useRouter();
  const edit = p.mode === "edit";
  const [name, setName] = useState(edit ? p.name : "");
  const [description, setDescription] = useState(edit ? p.description : "");
  const [category, setCategory] = useState<TargetCategory>(edit ? p.category : "organisation");
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, start] = useTransition();

  const submit = () =>
    start(async () => {
      setNotice(null);
      if (p.mode === "edit") {
        const r = await updateCampaignAction(p.campaignKey, name, description, category);
        setNotice(r.ok ? { kind: "ok", text: "Campaign details saved." } : { kind: "error", text: r.error });
        if (r.ok) router.refresh();
        return;
      }
      const r = await createCampaignAction(name, description, category);
      if (r.ok) router.push(`/campaigns?c=${r.key}`);
      else setNotice({ kind: "error", text: r.error });
    });

  return (
    <section className="card stack-sm" aria-label={edit ? "Campaign details" : "New campaign"}>
      <div>
        <h2>{edit ? "Campaign details" : "New campaign"}</h2>
        <p className="muted small">
          {edit
            ? "Rename the campaign, describe it, or change who it is for."
            : "A new campaign starts with the standard wording for the group you choose. You can edit the wording afterwards."}
        </p>
      </div>
      <div>
        <label htmlFor="campaign-name">Name</label>
        <input id="campaign-name" type="text" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
      </div>
      <div>
        <label htmlFor="campaign-description">Description</label>
        <textarea
          id="campaign-description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          style={{ minHeight: 70 }}
          maxLength={400}
        />
      </div>
      <div>
        <label htmlFor="campaign-category">Who it is for</label>
        <select id="campaign-category" value={category} onChange={(e) => setCategory(e.target.value as TargetCategory)}>
          {TARGET_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>
        <p className="hint">
          Only contacts in this category can be emailed by this campaign. Government campaigns cannot include the coupon offer, and private
          organisation contacts need a corporate-address confirmation before they are emailed.
        </p>
      </div>
      {notice ? (
        <div className={notice.kind === "ok" ? "notice notice-ok" : "notice notice-error"} role="status">
          {notice.text}
        </div>
      ) : null}
      <div className="row">
        <button type="button" className="btn btn-primary" onClick={submit} disabled={pending || !name.trim()}>
          {edit ? "Save details" : "Create campaign"}
        </button>
      </div>
    </section>
  );
}
