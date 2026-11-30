"use client";

import { MapPinPlus, Search } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PlaceSuggestion = {
  id?: string;
  label: string;
  address?: string;
  postcode?: string;
  lat: number;
  lng: number;
  kind: string;
  source: string;
  scope?: "public" | "personal";
  osmId?: string | null;
};

const SOURCE_TEXT: Record<string, string> = {
  osm: "OpenStreetMap",
  seed: "Saved place",
  db: "Saved place",
};

/**
 * Place search. Our own database is always searched first; outside results appear only
 * when nothing local matches, or when the person asks for more online results.
 */
export function PlaceSearchInput({
  value,
  onChange,
  onSelect,
  placeholder = "Search for a place",
  className,
  inputClassName,
  "aria-label": ariaLabel = "Search for a place",
  "data-testid": testId,
  onAddOnMap,
  saveOnPick = false,
  invalid = false,
}: {
  value: string;
  onChange: (value: string) => void;
  onSelect: (place: PlaceSuggestion) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  "aria-label"?: string;
  "data-testid"?: string;
  /** Adds an "Add on map" option as the last result, for when nothing suits. */
  onAddOnMap?: () => void;
  /** Store an outside result in our database when it is picked, so it is found locally next time. */
  saveOnPick?: boolean;
  invalid?: boolean;
}) {
  const listId = useId();
  const [hits, setHits] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [queriedOsm, setQueriedOsm] = useState(false);
  const [online, setOnline] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const skipNext = useRef(false);

  useEffect(() => {
    const q = value.trim();
    if (skipNext.current) {
      skipNext.current = false;
      return;
    }
    if (q.length < 2) {
      setHits([]);
      setQueriedOsm(false);
      return;
    }

    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setLoading(true);
      const url = `/api/places/search?q=${encodeURIComponent(q)}${online ? "&online=1" : ""}`;
      void fetch(url, { signal: ac.signal })
        .then((r) => r.json())
        .then((data: { results?: PlaceSuggestion[]; queriedOsm?: boolean }) => {
          setHits(data.results ?? []);
          setQueriedOsm(Boolean(data.queriedOsm));
          setOpen(true);
        })
        .catch(() => {
          /* aborted or network */
        })
        .finally(() => setLoading(false));
    }, 400);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [value, online]);

  async function pick(hit: PlaceSuggestion) {
    setOpen(false);
    setHits([]);
    setOnline(false);
    skipNext.current = true;
    onChange(hit.label);
    if (saveOnPick && hit.source === "osm") {
      try {
        const res = await fetch("/api/places", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ...hit, source: "osm", scope: "public" }),
        });
        const data = (await res.json()) as { place?: PlaceSuggestion };
        if (res.ok && data.place) {
          onSelect(data.place);
          return;
        }
      } catch {
        /* fall back to the unsaved result */
      }
    }
    onSelect(hit);
  }

  const showMoreOnline = !online && !queriedOsm && hits.length > 0 && value.trim().length >= 3;
  const showList = open && (hits.length > 0 || loading || Boolean(onAddOnMap) || queriedOsm);

  return (
    <div className={cn("relative", className)}>
      <Input
        value={value}
        onChange={(e) => {
          setOnline(false);
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => (hits.length > 0 || value.trim().length >= 2) && setOpen(true)}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 150);
        }}
        placeholder={placeholder}
        className={inputClassName}
        aria-label={ariaLabel}
        aria-invalid={invalid || undefined}
        aria-autocomplete="list"
        aria-controls={listId}
        data-testid={testId}
        autoComplete="off"
      />
      {showList && value.trim().length >= 2 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-[#E3EEEE] bg-white p-1 shadow-sm"
        >
          {loading && hits.length === 0 && <li className="px-3 py-2 text-sm text-[#5A6A6B]">Searching…</li>}
          {hits.map((hit) => (
            <li key={`${hit.source}-${hit.id ?? hit.osmId ?? hit.label}`}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                className="flex w-full flex-col rounded-lg px-3 py-2 text-left hover:bg-[#F0F7F7]"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void pick(hit)}
              >
                <span className="text-sm font-medium text-[#14383A]">{hit.label}</span>
                {hit.address && hit.address !== hit.label && (
                  <span className="line-clamp-1 text-xs text-[#5A6A6B]">{hit.address}</span>
                )}
                <span className="text-xs text-[#6B7C7D]">
                  {hit.scope === "personal" ? "My saved place" : (SOURCE_TEXT[hit.source] ?? "Saved place")}
                </span>
              </button>
            </li>
          ))}
          {!loading && hits.length === 0 && queriedOsm && (
            <li className="px-3 py-2 text-sm text-[#5A6A6B]">No places found</li>
          )}
          {showMoreOnline && (
            <li>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-[#167C80] hover:bg-[#F0F7F7]"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setOnline(true)}
              >
                <Search className="size-4" /> Search online for more
              </button>
            </li>
          )}
          {onAddOnMap && (
            <li>
              <button
                type="button"
                data-testid="add-on-map-option"
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium text-[#B5532A] hover:bg-[#FFF4EC]"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setOpen(false);
                  onAddOnMap();
                }}
              >
                <MapPinPlus className="size-4" /> Add on map
              </button>
            </li>
          )}
          {(queriedOsm || hits.some((h) => h.source === "osm")) && (
            <li className="px-3 py-1 text-[11px] text-[#6B7C7D]">
              Online results © OpenStreetMap contributors
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
