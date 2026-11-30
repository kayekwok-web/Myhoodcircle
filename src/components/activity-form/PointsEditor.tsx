"use client";

import dynamic from "next/dynamic";
import { ArrowDown, ArrowUp, GripVertical, MapPin, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { PlaceSearchInput, type PlaceSuggestion } from "@/components/places/PlaceSearchInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormPin } from "@/lib/activity-form";
import { POINTS_HELPER, POINT_TYPES } from "@/lib/activity-spec";
import type { PlaceType } from "@/lib/types";

const PointsMap = dynamic(() => import("@/components/activity-form/PointsMap").then((m) => m.PointsMap), {
  ssr: false,
  loading: () => (
    <div className="flex h-80 items-center justify-center rounded-2xl border border-[#E3EEEE] bg-[#F0F7F7] text-sm text-[#5A6A6B]">
      Loading map…
    </div>
  ),
});

function shortName(label: string): string {
  return label.split(",")[0]?.trim() || label;
}

/**
 * The "Where" section. The first point is the default destination people are
 * sent to. There is no limit on the number of points.
 */
export function PointsEditor({
  pins,
  locationLabel,
  onChange,
  organiserName,
  organiserAddress,
}: {
  pins: FormPin[];
  locationLabel: string;
  onChange: (next: { pins: FormPin[]; locationLabel: string }) => void;
  organiserName?: string;
  organiserAddress?: string;
}) {
  const [query, setQuery] = useState("");
  const [placing, setPlacing] = useState(false);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [addressError, setAddressError] = useState<string | null>(null);

  const emit = (next: FormPin[], label = locationLabel) => onChange({ pins: next, locationLabel: label });

  function addPin(lat: number, lng: number, label = "", description = "", fromSearch?: string) {
    const first = pins.length === 0;
    const pin: FormPin = { label, description, lat, lng, type: first ? "entrance" : "other" };
    emit([...pins, pin], first && fromSearch ? fromSearch : locationLabel);
    setPlacing(false);
  }

  function onSearchPick(place: PlaceSuggestion) {
    setQuery("");
    addPin(place.lat, place.lng, shortName(place.label), "", place.label);
  }

  async function addOrganiserAddress() {
    if (!organiserAddress) return;
    setAddressError(null);
    try {
      const res = await fetch(`/api/places/search?q=${encodeURIComponent(organiserAddress)}`);
      const data = (await res.json()) as { results?: PlaceSuggestion[] };
      const hit = data.results?.[0];
      if (!hit) {
        setAddressError("We couldn't find that address on the map. Search for it above instead.");
        return;
      }
      addPin(hit.lat, hit.lng, organiserName || shortName(hit.label), "", organiserAddress);
    } catch {
      setAddressError("Could not reach the server.");
    }
  }

  const patch = (index: number, change: Partial<FormPin>) =>
    emit(pins.map((p, i) => (i === index ? { ...p, ...change } : p)));

  function move(from: number, to: number) {
    if (to < 0 || to >= pins.length || from === to) return;
    const next = [...pins];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    emit(next);
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-[#5A6A6B]">{POINTS_HELPER}</p>
      <PlaceSearchInput
        value={query}
        onChange={setQuery}
        onSelect={onSearchPick}
        placeholder="Search for a place or address"
        inputClassName="h-11 rounded-xl text-base"
        aria-label="Search for a place or address"
        data-testid="pin-place-search"
      />
      <div className="flex flex-wrap gap-2">
        {organiserAddress && (
          <Button type="button" variant="outline" onClick={() => void addOrganiserAddress()}>
            <MapPin /> Use {organiserName ? `${organiserName}’s` : "the organiser’s"} address
          </Button>
        )}
        <Button
          type="button"
          variant={placing ? "default" : "outline"}
          aria-pressed={placing}
          onClick={() => setPlacing((v) => !v)}
        >
          <Plus /> Add a point
        </Button>
      </div>
      {placing && (
        <p className="text-sm font-medium text-[#B5532A]" role="status">
          Tap the map where the point is.
        </p>
      )}
      {addressError && <p className="text-sm text-red-600">{addressError}</p>}

      <PointsMap
        pins={pins}
        placing={placing}
        onMapClick={(lat, lng) => {
          if (pins.length === 0 || placing) addPin(lat, lng);
        }}
        onMove={(i, lat, lng) => patch(i, { lat, lng })}
      />
      {pins.length === 0 && (
        <p className="text-sm text-[#5A6A6B]">Search above, or tap the map to drop the first point.</p>
      )}

      <ol className="space-y-2">
        {pins.map((pin, index) => (
          <li
            key={index}
            draggable
            onDragStart={() => setDragFrom(index)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (dragFrom !== null) move(dragFrom, index);
              setDragFrom(null);
            }}
            onDragEnd={() => setDragFrom(null)}
            className="rounded-xl border border-[#E3EEEE] bg-white p-3"
            data-testid="point-row"
          >
            <div className="flex items-start gap-2">
              <GripVertical className="mt-2 size-4 shrink-0 cursor-grab text-[#8A9A9B]" aria-hidden />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex size-6 items-center justify-center rounded-full bg-[#167C80] text-xs font-semibold text-white">
                    {index + 1}
                  </span>
                  {index === 0 && (
                    <span className="rounded-full bg-[#FFF4EC] px-2 py-0.5 text-xs font-medium text-[#B5532A]">
                      Default destination
                    </span>
                  )}
                </div>
                <div className="grid gap-2 sm:grid-cols-[1fr_12rem]">
                  <Input
                    value={pin.label}
                    maxLength={120}
                    placeholder="Point name (required)"
                    aria-label={`Name of point ${index + 1}`}
                    onChange={(e) => patch(index, { label: e.target.value })}
                    className="h-10 rounded-lg"
                  />
                  <select
                    value={pin.type}
                    aria-label={`Type of point ${index + 1}`}
                    onChange={(e) => patch(index, { type: e.target.value as PlaceType })}
                    className="h-10 rounded-lg border border-input bg-background px-2 text-sm"
                  >
                    {POINT_TYPES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <Input
                  value={pin.description}
                  maxLength={400}
                  placeholder="Note (optional), e.g. step-free from the car park"
                  aria-label={`Note for point ${index + 1}`}
                  onChange={(e) => patch(index, { description: e.target.value })}
                  className="h-10 rounded-lg"
                />
              </div>
              <div className="flex shrink-0 flex-col gap-1">
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Move up" disabled={index === 0} onClick={() => move(index, index - 1)}>
                  <ArrowUp />
                </Button>
                <Button type="button" variant="ghost" size="icon-sm" aria-label="Move down" disabled={index === pins.length - 1} onClick={() => move(index, index + 1)}>
                  <ArrowDown />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove point ${index + 1}`}
                  onClick={() => emit(pins.filter((_, i) => i !== index), pins.length === 1 ? "" : locationLabel)}
                >
                  <Trash2 className="text-red-600" />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
