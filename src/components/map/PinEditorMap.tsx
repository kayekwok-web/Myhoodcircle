"use client";

import { useEffect, useMemo, useState } from "react";
import {
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { PlaceSearchInput } from "@/components/places/PlaceSearchInput";

export type DraftPin = {
  id: string;
  label: string;
  description: string;
  lat: number;
  lng: number;
  placeId?: string;
};

const markerIcon = L.icon({
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

function ClickToAdd({
  onAdd,
}: {
  onAdd: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onAdd(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

export function PinEditorMap({
  pins,
  onChange,
  center = [52.5703, 1.1157],
}: {
  pins: DraftPin[];
  onChange: (pins: DraftPin[]) => void;
  center?: [number, number];
}) {
  const [mounted, setMounted] = useState(false);
  const [placeQuery, setPlaceQuery] = useState("");
  useEffect(() => setMounted(true), []);

  const mapCenter = useMemo<[number, number]>(() => {
    if (pins[0]) return [pins[0].lat, pins[0].lng];
    return center;
  }, [pins, center]);

  if (!mounted) {
    return (
      <div className="flex h-72 items-center justify-center rounded-2xl border border-[#E3EEEE] bg-[#F0F7F7] text-sm text-[#5A6A6B]">
        Loading map…
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-[#5A6A6B]">
        Search a saved place (or OpenStreetMap if new), or tap the map to drop a
        pin.
      </p>
      <PlaceSearchInput
        value={placeQuery}
        onChange={setPlaceQuery}
        onSelect={(place) => {
          setPlaceQuery("");
          onChange([
            ...pins,
            {
              id: `pin-${Date.now()}-${pins.length}`,
              label: place.label.split(",")[0]?.trim() || place.label,
              description: place.label,
              lat: place.lat,
              lng: place.lng,
              placeId: place.id,
            },
          ]);
        }}
        placeholder="Search place for a pin…"
        inputClassName="h-11 rounded-xl text-base"
        aria-label="Search place for a pin"
        data-testid="pin-place-search"
      />
      <div className="h-80 overflow-hidden rounded-2xl border border-[#D7E4E5]">
        <MapContainer
          center={mapCenter}
          zoom={14}
          className="h-full w-full"
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ClickToAdd
            onAdd={(lat, lng) =>
              onChange([
                ...pins,
                {
                  id: `pin-${Date.now()}-${pins.length}`,
                  label: `Pin ${pins.length + 1}`,
                  description: "",
                  lat,
                  lng,
                },
              ])
            }
          />
          {pins.map((pin) => (
            <Marker
              key={pin.id}
              position={[pin.lat, pin.lng]}
              icon={markerIcon}
            >
              <Popup>{pin.label}</Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>

      <ul className="space-y-2">
        {pins.map((pin, index) => (
          <li
            key={pin.id}
            className="rounded-xl border border-[#E3EEEE] bg-white p-3"
          >
            <div className="flex flex-wrap items-start gap-2">
              <div className="min-w-0 flex-1 space-y-2">
                <input
                  value={pin.label}
                  onChange={(e) => {
                    const next = [...pins];
                    next[index] = { ...pin, label: e.target.value, placeId: undefined };
                    onChange(next);
                  }}
                  placeholder="Label (e.g. Car Park A, Tree 7)"
                  className="h-10 w-full rounded-lg border border-[#D7E4E5] px-3 text-sm"
                />
                <textarea
                  value={pin.description}
                  onChange={(e) => {
                    const next = [...pins];
                    next[index] = { ...pin, description: e.target.value };
                    onChange(next);
                  }}
                  placeholder="Short description (optional)"
                  rows={2}
                  className="w-full rounded-lg border border-[#D7E4E5] px-3 py-2 text-sm"
                />
                <p className="text-xs text-[#8A9A9B]">
                  {pin.lat.toFixed(5)}, {pin.lng.toFixed(5)}
                  {pin.placeId ? " · saved place" : ""}
                </p>
              </div>
              <button
                type="button"
                className="rounded-lg px-2 py-1 text-sm font-medium text-red-600 hover:bg-red-50"
                onClick={() => onChange(pins.filter((p) => p.id !== pin.id))}
              >
                Remove
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
