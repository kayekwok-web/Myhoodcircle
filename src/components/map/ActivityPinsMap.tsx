"use client";

import { useEffect, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { directionsUrl, geoUri } from "@/lib/geo";
import { PlaceIcon, placeTypeLabel } from "@/lib/place-icons";
import type { Place } from "@/lib/types";
import { cn } from "@/lib/utils";

const TYPE_COLOURS: Record<string, string> = {
  entrance: "#F28C5B",
  accessible_entrance: "#2F6FDE",
  parking: "#6B5BD6",
  meeting: "#167C80",
  stage: "#C2417A",
  stall: "#B58A00",
  toilet: "#4F7F3A",
  wheelchair_viewing: "#2F6FDE",
};

function iconFor(n: number, type: string, active: boolean) {
  const size = active ? 36 : 30;
  const colour = TYPE_COLOURS[type] ?? "#5A6A6B";
  const ring = active ? "box-shadow:0 0 0 4px rgba(20,56,58,.35),0 2px 6px rgba(0,0,0,.3)" : "box-shadow:0 2px 6px rgba(0,0,0,.3)";
  return L.divIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${colour};color:#fff;font:600 13px/${size - 4}px system-ui;text-align:center;border:2px solid #fff;${ring}">${n}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -size / 2],
  });
}

function Focus({ place }: { place: Place | null }) {
  const map = useMap();
  useEffect(() => {
    if (place) map.setView([place.lat, place.lng], Math.max(map.getZoom(), 16));
  }, [place, map]);
  return null;
}

/**
 * All of an activity's map points, numbered and coloured by type. The list and the markers
 * highlight each other. The first point is the default destination.
 */
export function ActivityPinsMap({ places: allPlaces }: { places: Place[] }) {
  // The shuttle bus entry stays in the data but is omitted from the map and its buttons at launch.
  const places = allPlaces.filter((place) => place.type !== "shuttle");
  const [mounted, setMounted] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  useEffect(() => setMounted(true), []);

  if (!places.length) return null;
  if (!mounted) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-[#E3EEEE] bg-[#F0F7F7] text-sm text-[#5A6A6B]">
        Loading map…
      </div>
    );
  }

  const center: [number, number] = [places[0].lat, places[0].lng];
  const active = places.find((p) => p.id === activeId) ?? null;

  return (
    <div className="space-y-3">
      <div className="h-72 overflow-hidden rounded-2xl border border-[#D7E4E5]" data-testid="activity-map">
        <MapContainer center={center} zoom={14} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Focus place={active} />
          {places.map((place, i) => (
            <Marker
              key={place.id}
              position={[place.lat, place.lng]}
              icon={iconFor(i + 1, place.type, place.id === activeId)}
              eventHandlers={{ click: () => setActiveId(place.id) }}
            >
              <Popup>
                <strong>{place.name}</strong>
                <br />
                {placeTypeLabel(place.type)}
                {place.note ? <p>{place.note}</p> : null}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
      <ul className="space-y-2">
        {places.map((place, i) => (
          <li
            key={place.id}
            data-testid="map-point"
            onClick={() => setActiveId(place.id)}
            className={cn(
              "flex cursor-pointer flex-wrap items-center justify-between gap-2 rounded-xl border bg-white px-3 py-2",
              place.id === activeId ? "border-[#14383A] ring-2 ring-[#14383A]/20" : "border-[#E3EEEE]",
            )}
          >
            <div className="flex min-w-0 items-start gap-2">
              <span
                className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white"
                style={{ background: TYPE_COLOURS[place.type] ?? "#5A6A6B" }}
              >
                {i + 1}
              </span>
              <PlaceIcon type={place.type} />
              <div className="min-w-0">
                <p className="font-semibold text-[#14383A]">
                  {place.name}
                  <span className="ml-2 text-xs font-normal text-[#6B7C7D]">{placeTypeLabel(place.type)}</span>
                  {i === 0 && <span className="ml-2 text-xs font-medium text-[#B5532A]">Main location</span>}
                </p>
                {(place.address || place.postcode) && (
                  <p className="text-sm text-[#5A6A6B]">{[place.address, place.postcode].filter(Boolean).join(", ")}</p>
                )}
                {place.note && <p className="text-sm text-[#5A6A6B]">{place.note}</p>}
              </div>
            </div>
            <div className="flex gap-2">
              <a
                href={geoUri(place)}
                onClick={(e) => e.stopPropagation()}
                className="inline-flex min-h-10 items-center rounded-lg border border-[#167C80] px-3 text-sm font-semibold text-[#167C80]"
              >
                Open maps app
              </a>
              <a
                href={directionsUrl(place)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="inline-flex min-h-10 items-center rounded-lg bg-[#167C80] px-3 text-sm font-semibold text-white"
              >
                Get directions
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
