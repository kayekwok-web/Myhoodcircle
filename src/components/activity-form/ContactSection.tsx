"use client";

import { Mail, Plus, X } from "lucide-react";
import { useState } from "react";
import { InviteToManage, type InviteConfig } from "@/components/activity-form/CoOrganisersSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { INVITE_REMARK, type ContactForm } from "@/lib/activity-spec";

type FieldKey = "name" | "phone" | "email" | "website";

const FIELDS: ReadonlyArray<{
  key: FieldKey;
  label: string;
  type: string;
  placeholder?: string;
}> = [
  { key: "name", label: "Contact name", type: "text", placeholder: "e.g. Events team" },
  { key: "email", label: "Email", type: "email" },
  { key: "phone", label: "Phone", type: "tel" },
  { key: "website", label: "Website / social", type: "text", placeholder: "https://" },
];

/**
 * Contact & links. Every field is optional, starts from the profile's details and can be
 * changed for this activity. When an email is filled in, the owner can invite that person
 * to manage the activity.
 */
export function ContactSection({
  contact,
  onChange,
  disabledFields = [],
  simple = false,
  invite,
}: {
  contact: ContactForm;
  onChange: (next: ContactForm) => void;
  disabledFields?: ReadonlyArray<keyof ContactForm>;
  /** The Myself short form asks for a name, a phone number and any extra links. */
  simple?: boolean;
  /** Present only for the owner; hides the invite button when absent. */
  invite?: InviteConfig;
}) {
  const [inviteOpen, setInviteOpen] = useState(false);
  const fields = simple ? FIELDS.filter((f) => f.key === "name" || f.key === "phone") : FIELDS;
  const links = contact.links ?? [];
  const canInvite = Boolean(invite) && !simple && contact.email.trim().includes("@");

  return (
    <div className="space-y-5">
      {fields.map((f) => (
        <div key={f.key} className="space-y-2">
          <Label htmlFor={`contact-${f.key}`}>{f.label} (optional)</Label>
          <div className={f.key === "email" && canInvite ? "grid items-center gap-3 sm:grid-cols-[1fr_auto]" : ""}>
            <Input
              id={`contact-${f.key}`}
              type={f.type}
              value={contact[f.key]}
              disabled={disabledFields.includes(f.key)}
              onChange={(e) => onChange({ ...contact, [f.key]: e.target.value })}
              placeholder={f.placeholder}
              className="h-11 w-full rounded-xl"
            />
            {f.key === "email" && canInvite && (
              <Button
                type="button"
                variant="outline"
                className="h-11"
                aria-expanded={inviteOpen}
                onClick={() => setInviteOpen((v) => !v)}
              >
                <Mail /> Invite to manage
              </Button>
            )}
          </div>
          {f.key === "email" && canInvite && <p className="text-xs text-[#6B7C7D]">{INVITE_REMARK}</p>}
          {f.key === "email" && invite && !simple && (
            <InviteToManage config={invite} open={inviteOpen} defaultEmail={contact.email} />
          )}
        </div>
      ))}

      <div className="space-y-3">
        {links.map((link, i) => (
          <div key={i} className="grid grid-cols-[1fr_auto] items-center gap-3">
            <Input
              aria-label={`More website or social link ${i + 1}`}
              value={link}
              onChange={(e) => onChange({ ...contact, links: links.map((l, j) => (j === i ? e.target.value : l)) })}
              placeholder="https://"
              className="h-11 rounded-xl"
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Remove this link"
              onClick={() => onChange({ ...contact, links: links.filter((_, j) => j !== i) })}
            >
              <X />
            </Button>
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => onChange({ ...contact, links: [...links, ""] })}>
          <Plus /> Add another link
        </Button>
      </div>
      <p className="text-sm text-[#6B7C7D]">Anything you fill in here is shown publicly on the activity. Leave a field blank to keep it off.</p>
    </div>
  );
}
