"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type PlaceSuggestion = {
  id?: string;
  label: string;
  lat: number;
  lng: number;
  kind: string;
  source: string;
  osmId?: string | null;
};

export function PlaceSearchInput({
  value,
  onChange,
  onSelect,
  placeholder = "Search for a place",
  className,
  inputClassName,
  "aria-label": ariaLabel = "Search for a place",
  "data-testid": testId,
}: {
  value: string;
  onChange: (value: string) => void;
  onSelect: (place: PlaceSuggestion) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  "aria-label"?: string;
  "data-testid"?: string;
}) {
  const listId = useId();
  const [hits, setHits] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [queriedOsm, setQueriedOsm] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const q = value.trim();
    if (q.length < 1) {
      setHits([]);
      setQueriedOsm(false);
      return;
    }

    const timer = window.setTimeout(() => {
      abortRef.current?.abort();
      const ac = new AbortController();
      abortRef.current = ac;
      setLoading(true);
      void fetch(`/api/places/search?q=${encodeURIComponent(q)}`, {
        signal: ac.signal,
      })
        .then((r) => r.json())
        .then(
          (data: {
            results?: PlaceSuggestion[];
            queriedOsm?: boolean;
          }) => {
            setHits(data.results ?? []);
            setQueriedOsm(Boolean(data.queriedOsm));
            setOpen(true);
          },
        )
        .catch(() => {
          /* aborted or network */
        })
        .finally(() => setLoading(false));
    }, 280);

    return () => {
      window.clearTimeout(timer);
      abortRef.current?.abort();
    };
  }, [value]);

  async function pick(hit: PlaceSuggestion) {
    setOpen(false);
    setHits([]);
    onChange(hit.label);

    if (hit.source === "osm" || !hit.id) {
      try {
        const res = await fetch("/api/places", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            label: hit.label,
            lat: hit.lat,
            lng: hit.lng,
            kind: hit.kind,
            osmId: hit.osmId,
            source: hit.source === "user" ? "user" : "osm",
          }),
        });
        const data = (await res.json()) as { place?: PlaceSuggestion };
        if (res.ok && data.place) {
          onSelect(data.place);
          return;
        }
      } catch {
        /* fall through with OSM coords */
      }
    }
    onSelect(hit);
  }

  return (
    <div className={cn("relative", className)}>
      <Input
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => hits.length > 0 && setOpen(true)}
        onBlur={() => {
          window.setTimeout(() => setOpen(false), 150);
        }}
        placeholder={placeholder}
        className={inputClassName}
        aria-label={ariaLabel}
        aria-autocomplete="list"
        aria-controls={listId}
        data-testid={testId}
        autoComplete="off"
      />
      {open && (hits.length > 0 || loading) && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-xl border border-[#E3EEEE] bg-white p-1 shadow-sm"
        >
          {loading && hits.length === 0 && (
            <li className="px-3 py-2 text-sm text-[#5A6A6B]">Searching…</li>
          )}
          {hits.map((hit) => (
            <li key={`${hit.source}-${hit.id ?? hit.osmId ?? hit.label}`}>
              <button
                type="button"
                role="option"
                className="flex w-full flex-col rounded-lg px-3 py-2 text-left hover:bg-[#F0F7F7]"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => void pick(hit)}
              >
                <span className="text-sm font-medium text-[#14383A]">
                  {hit.label}
                </span>
                <span className="text-xs text-[#6B7C7D]">
                  {hit.source === "osm"
                    ? "OpenStreetMap"
                    : hit.source === "seed"
                      ? "Saved"
                      : "Saved place"}
                </span>
              </button>
            </li>
          ))}
          {!loading && hits.length === 0 && queriedOsm && (
            <li className="px-3 py-2 text-sm text-[#5A6A6B]">No places found</li>
          )}
        </ul>
      )}
    </div>
  );
}
