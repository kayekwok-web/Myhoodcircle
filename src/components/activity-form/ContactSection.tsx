"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ContactForm } from "@/lib/activity-spec";

const FIELDS = [
  { key: "name", hide: "hideName", label: "Contact name", type: "text" },
  { key: "phone", hide: "hidePhone", label: "Phone", type: "tel" },
  { key: "email", hide: "hideEmail", label: "Email", type: "email" },
  { key: "address", hide: "hideAddress", label: "Address", type: "text" },
  { key: "website", hide: "hideWebsite", label: "Website", type: "text" },
] as const;

/** Every contact field is optional and has its own Hide toggle. Hidden fields are never shown publicly. */
export function ContactSection({
  contact,
  onChange,
  disabledFields = [],
  simple = false,
}: {
  contact: ContactForm;
  onChange: (next: ContactForm) => void;
  disabledFields?: ReadonlyArray<keyof ContactForm>;
  /** The Myself short form only asks for a name and a phone number. */
  simple?: boolean;
}) {
  const fields = simple ? FIELDS.filter((f) => f.key === "name" || f.key === "phone") : FIELDS;
  return (
    <div className="space-y-3">
      {fields.map((f) => (
        <div key={f.key} className="grid items-end gap-2 sm:grid-cols-[1fr_auto]">
          <div className="space-y-2">
            <Label htmlFor={`contact-${f.key}`}>{f.label} (optional)</Label>
            <Input
              id={`contact-${f.key}`}
              type={f.type}
              value={contact[f.key]}
              disabled={disabledFields.includes(f.key)}
              onChange={(e) => onChange({ ...contact, [f.key]: e.target.value })}
              placeholder={f.key === "website" ? "https://" : undefined}
              className="h-11 rounded-xl"
            />
          </div>
          <label className="flex h-11 items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="size-4 accent-[#167C80]"
              checked={contact[f.hide]}
              onChange={(e) => onChange({ ...contact, [f.hide]: e.target.checked })}
            />
            Hide
          </label>
        </div>
      ))}
      <p className="text-xs text-[#6B7C7D]">Fields marked Hide are kept private and not shown on the activity.</p>
    </div>
  );
}
