"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type SavedPin = {
  id: string;
  label: string;
  address: string;
  postcode: string;
  lat: number;
  lng: number;
};

/** The account's own saved location pins, separate from hearted activities and coupons. */
export function SavedPinsSection() {
  const [pins, setPins] = useState<SavedPin[] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ label: "", address: "", postcode: "" });
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/places", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { places?: SavedPin[] }) => setPins(data.places ?? []))
      .catch(() => setPins([]));
  }, []);

  function startEdit(pin: SavedPin) {
    setError(null);
    setRemoving(null);
    setEditing(pin.id);
    setDraft({ label: pin.label, address: pin.address, postcode: pin.postcode });
  }

  async function save(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/places/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = (await res.json()) as { place?: SavedPin; error?: string };
      if (!res.ok || !data.place) {
        setError(data.error ?? "Could not save the pin.");
        return;
      }
      setPins((list) => (list ?? []).map((pin) => (pin.id === id ? { ...pin, ...data.place } : pin)));
      setEditing(null);
    } catch {
      setError("Could not save the pin.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/places/${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Could not delete the pin.");
        return;
      }
      setPins((list) => (list ?? []).filter((pin) => pin.id !== id));
      setRemoving(null);
      if (editing === id) setEditing(null);
    } catch {
      setError("Could not delete the pin.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="Saved pins" className="space-y-3 rounded-2xl border border-[#E3EEEE] bg-white p-4">
      <div>
        <h2 className="font-semibold text-[#14383A]">Saved pins</h2>
        <p className="text-xs text-[#5A6A6B]">
          Places you saved on your account. These are separate from activities and coupons you hearted.
        </p>
      </div>
      {pins === null ? (
        <p className="text-sm text-[#5A6A6B]">Loading saved pins…</p>
      ) : pins.length === 0 ? (
        <p className="text-sm text-[#5A6A6B]">
          No saved pins yet. On an activity, set a pin to My saved and it will show up here.
        </p>
      ) : (
        <ul className="divide-y divide-[#E3EEEE]">
          {pins.map((pin) => (
            <li key={pin.id} className="space-y-2 py-3" data-testid="saved-pin">
              {editing === pin.id ? (
                <div className="space-y-2">
                  <div className="space-y-1">
                    <Label htmlFor={`pin-name-${pin.id}`}>Pin name</Label>
                    <Input
                      id={`pin-name-${pin.id}`}
                      value={draft.label}
                      maxLength={200}
                      onChange={(e) => setDraft((d) => ({ ...d, label: e.target.value }))}
                      className="h-10 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`pin-address-${pin.id}`}>Address</Label>
                    <Input
                      id={`pin-address-${pin.id}`}
                      value={draft.address}
                      maxLength={300}
                      onChange={(e) => setDraft((d) => ({ ...d, address: e.target.value }))}
                      className="h-10 rounded-lg"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`pin-postcode-${pin.id}`}>Postcode</Label>
                    <Input
                      id={`pin-postcode-${pin.id}`}
                      value={draft.postcode}
                      maxLength={12}
                      onChange={(e) => setDraft((d) => ({ ...d, postcode: e.target.value }))}
                      className="h-10 rounded-lg"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" disabled={busy} onClick={() => void save(pin.id)}>
                      {busy ? "Saving…" : "Save"}
                    </Button>
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="truncate font-medium text-[#14383A]">{pin.label}</p>
                    <p className="truncate text-xs text-[#6B7C7D]">
                      {[pin.address, pin.postcode].filter(Boolean).join(", ") || "No address"}
                    </p>
                  </div>
                  <Button type="button" variant="outline" size="sm" onClick={() => startEdit(pin)}>
                    Edit
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => { setRemoving(pin.id); setEditing(null); }}>
                    Delete
                  </Button>
                </div>
              )}
              {removing === pin.id && (
                <div className="space-y-2 rounded-xl bg-[#FFF4EC] p-3 text-sm">
                  <p className="text-[#14383A]">Delete {pin.label}? Activities that already use it keep their own pin.</p>
                  <div className="flex gap-2">
                    <Button type="button" size="sm" disabled={busy} onClick={() => void remove(pin.id)}>
                      {busy ? "Deleting…" : "Delete pin"}
                    </Button>
                    <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => setRemoving(null)}>
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
