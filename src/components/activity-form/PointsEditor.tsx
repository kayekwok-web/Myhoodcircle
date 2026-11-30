"use client";

import dynamic from "next/dynamic";
import { ArrowDown, ArrowUp, Crosshair, GripVertical, MapPin, Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PlaceSearchInput, type PlaceSuggestion } from "@/components/places/PlaceSearchInput";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { FormPin } from "@/lib/activity-form";
import {
  LOCATION_DETAIL_PLACEHOLDER,
  LOCATION_TAGS,
  PIN_SCOPES,
  POINTS_HELPER,
  POINT_TYPES,
  VALIDATION,
  type PinScope,
} from "@/lib/activity-spec";
import { cn } from "@/lib/utils";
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

export type WhereValue = {
  pins: FormPin[];
  locationLabel: string;
  locationDetail: string;
  locationTags: string[];
  locationTagsOther: string;
};

function scopeOf(place: PlaceSuggestion): PinScope {
  if (place.scope === "personal") return "saved";
  return "public";
}

/**
 * The "Where" section: a required main location (searched in our own database first), any
 * number of extra named map points, and tags that describe the place. The first point is the
 * default destination people are sent to.
 */
export function PointsEditor({
  value,
  onChange,
  organiserName,
  organiserAddress,
  canPrefill = false,
  showErrors = false,
}: {
  value: WhereValue;
  onChange: (next: Partial<WhereValue>) => void;
  organiserName?: string;
  organiserAddress?: string;
  /** Start the main location from the profile's address (new activities only). */
  canPrefill?: boolean;
  showErrors?: boolean;
}) {
  const { pins, locationLabel, locationDetail, locationTags, locationTagsOther } = value;
  const [target, setTarget] = useState<"main" | "pin" | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [pinQuery, setPinQuery] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const [focus, setFocus] = useState<{ index: number; n: number } | null>(null);
  const [dragFrom, setDragFrom] = useState<number | null>(null);
  const [addressError, setAddressError] = useState<string | null>(null);

  const current = useRef({ pins, locationLabel, onChange });
  const lastPrefill = useRef("");
  useEffect(() => {
    current.current = { pins, locationLabel, onChange };
  });

  useEffect(() => {
    const address = organiserAddress?.trim();
    if (!canPrefill || !address) return;
    const now = current.current;
    const untouched = now.pins.length === 0 && !now.locationLabel.trim();
    const stillOurs = lastPrefill.current !== "" && now.locationLabel === lastPrefill.current;
    if (!untouched && !stillOurs) return;
    lastPrefill.current = address;
    let stale = false;
    const apply = (label: string, nextPins: FormPin[]) => {
      if (!stale) current.current.onChange({ pins: nextPins, locationLabel: label });
    };
    apply(address, []);
    fetch(`/api/places/search?q=${encodeURIComponent(address)}`)
      .then((res) => res.json() as Promise<{ results?: PlaceSuggestion[] }>)
      .then((data) => {
        const hit = data.results?.[0];
        if (!hit) return;
        const pin: FormPin = {
          label: shortName(hit.label),
          description: "",
          lat: hit.lat,
          lng: hit.lng,
          type: "entrance",
          scope: scopeOf(hit),
          address: hit.address ?? address,
          locationId: hit.id ?? "",
        };
        apply(address, [pin]);
      })
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [organiserAddress, canPrefill]);

  const emit = (next: FormPin[], label = locationLabel) => onChange({ pins: next, locationLabel: label });
  const hasMain = pins.length > 0;

  function makePin(place: PlaceSuggestion): FormPin {
    return {
      label: shortName(place.label),
      description: "",
      lat: place.lat,
      lng: place.lng,
      type: "entrance",
      scope: scopeOf(place),
      address: place.address ?? "",
      locationId: place.id ?? "",
    };
  }

  function pickMain(place: PlaceSuggestion) {
    const pin = makePin(place);
    emit(hasMain ? [pin, ...pins.slice(1)] : [pin], place.label);
    setTarget(null);
    setActive(0);
  }

  function pickExtra(place: PlaceSuggestion) {
    setPinQuery("");
    const pin = { ...makePin(place), type: "other" as PlaceType };
    emit(hasMain ? [...pins, pin] : [pin], hasMain ? locationLabel : place.label);
    setActive(hasMain ? pins.length : 0);
    setTarget(null);
  }

  function addOnMap(lat: number, lng: number) {
    const blank: FormPin = {
      label: "",
      description: "",
      lat,
      lng,
      type: "other",
      scope: "activity",
      address: "",
      locationId: "",
    };
    if (target === "main" || !hasMain) {
      const typed = locationLabel.trim();
      const pin = { ...blank, type: "entrance" as PlaceType, label: shortName(typed) };
      emit(hasMain ? [pin, ...pins.slice(1)] : [pin], typed);
      setActive(0);
    } else {
      emit([...pins, blank]);
      setActive(pins.length);
    }
    setTarget(null);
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
      const pin = { ...makePin(hit), label: organiserName || shortName(hit.label), address: organiserAddress };
      emit(hasMain ? [...pins, pin] : [pin], hasMain ? locationLabel : organiserAddress);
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
    setActive(to);
  }

  function focusPin(index: number) {
    setActive(index);
    setMapOpen(true);
    setFocus({ index, n: (focus?.n ?? 0) + 1 });
  }

  const showMap = mapOpen || target !== null;
  const noMain = showErrors && !hasMain;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <label htmlFor="main-location" className="text-sm font-medium">
          Main location <span className="text-[#B5532A]">★</span>
        </label>
        <PlaceSearchInput
          value={locationLabel}
          onChange={(v) => onChange({ locationLabel: v })}
          onSelect={pickMain}
          onAddOnMap={() => {
            setTarget("main");
            setMapOpen(true);
          }}
          saveOnPick
          placeholder="Search by place name, address or postcode"
          inputClassName="h-11 rounded-xl text-base"
          aria-label="Main location"
          data-testid="main-location-search"
        />
        {noMain && (
          <p className="text-sm text-red-600" role="alert">
            {VALIDATION.location}
          </p>
        )}
        {hasMain && (
          <p className="flex items-center gap-1 text-sm text-[#14383A]" data-testid="main-location-chosen">
            <MapPin className="size-4 text-[#167C80]" />{" "}
            {pins[0].address && pins[0].label && pins[0].address.toLowerCase().startsWith(pins[0].label.toLowerCase())
              ? pins[0].address
              : [pins[0].label || "Main location", pins[0].address].filter(Boolean).join(", ")}
          </p>
        )}
        {hasMain && (
          <Input
            aria-label="Location details"
            value={locationDetail}
            maxLength={200}
            onChange={(e) => onChange({ locationDetail: e.target.value })}
            placeholder={LOCATION_DETAIL_PLACEHOLDER}
            className="h-11 rounded-xl"
            data-testid="location-detail"
          />
        )}
      </div>

      <p className="text-sm text-[#5A6A6B]">{POINTS_HELPER}</p>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant={target === "pin" ? "default" : "outline"}
          aria-pressed={target === "pin"}
          onClick={() => {
            setTarget((t) => (t === "pin" ? null : "pin"));
            setMapOpen(true);
          }}
        >
          <Plus /> Add a pin
        </Button>
        <Button type="button" variant="outline" aria-expanded={showMap} onClick={() => setMapOpen((v) => !v)}>
          <Crosshair /> {showMap ? "Hide map" : hasMain ? "Show map" : "Open map"}
        </Button>
        {organiserAddress && (
          <Button type="button" variant="outline" onClick={() => void addOrganiserAddress()}>
            <MapPin /> Use {organiserName ? `${organiserName}’s` : "the organiser’s"} address
          </Button>
        )}
      </div>

      {target === "pin" && (
        <div className="space-y-2 rounded-xl border border-dashed border-[#F28C5B] bg-[#FFF9F5] p-3">
          <p className="text-sm font-medium text-[#B5532A]" role="status">
            Search for a venue or saved place, or tap the map where the pin goes.
          </p>
          <PlaceSearchInput
            value={pinQuery}
            onChange={setPinQuery}
            onSelect={pickExtra}
            saveOnPick
            placeholder="Search for a place"
            inputClassName="h-10 rounded-lg"
            aria-label="Search for a place to pin"
            data-testid="pin-place-search"
          />
        </div>
      )}
      {target === "main" && (
        <p className="text-sm font-medium text-[#B5532A]" role="status">
          Tap the map where the main location is, then give it a name below.
        </p>
      )}
      {addressError && <p className="text-sm text-red-600">{addressError}</p>}

      {showMap && (
        <PointsMap
          pins={pins}
          placing={target !== null}
          onMapClick={(lat, lng) => {
            if (target !== null || !hasMain) addOnMap(lat, lng);
          }}
          onMove={(i, lat, lng) => patch(i, { lat, lng })}
          activeIndex={active}
          onSelect={setActive}
          focus={focus}
        />
      )}

      <ol className="space-y-2">
        {pins.map((pin, index) => {
          const nameMissing = showErrors && !pin.label.trim();
          const badCoords = !Number.isFinite(pin.lat) || !Number.isFinite(pin.lng) || Math.abs(pin.lat) > 90 || Math.abs(pin.lng) > 180;
          return (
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
              onClick={() => setActive(index)}
              className={cn(
                "rounded-xl border bg-white p-3",
                active === index ? "border-[#F28C5B] ring-2 ring-[#F28C5B]/30" : "border-[#E3EEEE]",
              )}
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
                        Main location · default destination
                      </span>
                    )}
                    <span className="text-xs text-[#6B7C7D]">
                      {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
                    </span>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-[1fr_12rem]">
                    <Input
                      value={pin.label}
                      maxLength={120}
                      placeholder="Name (required)"
                      aria-label={`Name of point ${index + 1}`}
                      aria-invalid={nameMissing}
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
                  {nameMissing && <p className="text-xs text-red-600">{VALIDATION.pinName}</p>}
                  {badCoords && <p className="text-xs text-red-600">{VALIDATION.pinOnMap}</p>}
                  <Input
                    value={pin.address}
                    maxLength={200}
                    placeholder="Address (optional)"
                    aria-label={`Address of point ${index + 1}`}
                    onChange={(e) => patch(index, { address: e.target.value })}
                    className="h-10 rounded-lg"
                  />
                  <Input
                    value={pin.description}
                    maxLength={400}
                    placeholder="Note (optional), e.g. step-free from the car park"
                    aria-label={`Note for point ${index + 1}`}
                    onChange={(e) => patch(index, { description: e.target.value })}
                    className="h-10 rounded-lg"
                  />
                  <div className="space-y-1">
                    <select
                      value={pin.scope}
                      aria-label={`Who can find point ${index + 1}`}
                      onChange={(e) => patch(index, { scope: e.target.value as PinScope, locationId: "" })}
                      className="h-10 w-full rounded-lg border border-input bg-background px-2 text-sm sm:w-64"
                    >
                      {PIN_SCOPES.map((sc) => (
                        <option key={sc.id} value={sc.id}>
                          {sc.label}
                        </option>
                      ))}
                    </select>
                    <p className="text-xs text-[#6B7C7D]">{PIN_SCOPES.find((sc) => sc.id === pin.scope)?.hint}</p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-1">
                  <Button type="button" variant="ghost" size="icon-sm" aria-label={`Show point ${index + 1} on the map`} onClick={() => focusPin(index)}>
                    <Crosshair />
                  </Button>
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
                    onClick={() => {
                      emit(pins.filter((_, i) => i !== index), pins.length === 1 ? "" : locationLabel);
                      setActive(null);
                    }}
                  >
                    <Trash2 className="text-red-600" />
                  </Button>
                </div>
              </div>
            </li>
          );
        })}
      </ol>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">About this place</legend>
        <div className="flex flex-wrap gap-2">
          {LOCATION_TAGS.map((tag) => {
            const on = locationTags.includes(tag.id);
            return (
              <button
                key={tag.id}
                type="button"
                aria-pressed={on}
                onClick={() =>
                  onChange({ locationTags: on ? locationTags.filter((t) => t !== tag.id) : [...locationTags, tag.id] })
                }
                className={cn(
                  "min-h-10 rounded-full border px-3 text-sm transition",
                  on ? "border-[#167C80] bg-[#E8F4F4] font-medium text-[#14383A]" : "border-[#D7E4E5] bg-white hover:border-[#167C80]/50",
                )}
              >
                {tag.label}
              </button>
            );
          })}
        </div>
        <Input
          value={locationTagsOther}
          maxLength={200}
          placeholder="Others (optional)"
          aria-label="Other things about this place"
          onChange={(e) => onChange({ locationTagsOther: e.target.value })}
          className="h-10 rounded-lg"
        />
      </fieldset>
    </div>
  );
}
