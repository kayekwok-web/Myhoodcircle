"use client";

import { Label } from "@/components/ui/label";

export interface LinkOption {
  id: string;
  label: string;
}

export function LinkedItemSelect({
  id,
  label,
  hint,
  noneLabel,
  emptyText,
  options,
  value,
  loading,
  onChange,
}: {
  id: string;
  label: string;
  hint: string;
  noneLabel: string;
  emptyText: string;
  options: LinkOption[];
  value: string;
  loading: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      <select
        id={id}
        value={value}
        disabled={loading}
        onChange={(e) => onChange(e.target.value)}
        className="h-11 w-full rounded-xl border border-input bg-white px-3 text-sm text-[#14383A] focus-visible:border-ring focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60"
      >
        <option value="">{loading ? "Loading…" : noneLabel}</option>
        {options.map((o) => (
          <option key={o.id} value={o.id}>
            {o.label}
          </option>
        ))}
      </select>
      <p className="text-xs text-[#5A6A6B]">
        {!loading && options.length === 0 ? emptyText : hint}
      </p>
    </div>
  );
}
