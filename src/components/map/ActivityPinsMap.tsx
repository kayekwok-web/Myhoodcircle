"use client";

import { useEffect, useState } from "react";
import { MapContainer, Marker, Popup, TileLayer } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { directionsUrl, geoUri } from "@/lib/geo";
import type { Place } from "@/lib/types";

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

export function ActivityPinsMap({ places }: { places: Place[] }) {
  const [mounted, setMounted] = useState(false);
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

  return (
    <div className="space-y-3">
      <div className="h-72 overflow-hidden rounded-2xl border border-[#D7E4E5]">
        <MapContainer center={center} zoom={14} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {places.map((place) => (
            <Marker
              key={place.id}
              position={[place.lat, place.lng]}
              icon={markerIcon}
            >
              <Popup>
                <strong>{place.name}</strong>
                {place.note ? <p>{place.note}</p> : null}
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
      <ul className="space-y-2">
        {places.map((place) => (
          <li
            key={place.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E3EEEE] bg-white px-3 py-2"
          >
            <div className="min-w-0">
              <p className="font-semibold text-[#14383A]">{place.name}</p>
              {place.note && (
                <p className="text-sm text-[#5A6A6B]">{place.note}</p>
              )}
            </div>
            <div className="flex gap-2">
              <a
                href={geoUri(place)}
                className="inline-flex min-h-10 items-center rounded-lg border border-[#167C80] px-3 text-sm font-semibold text-[#167C80]"
              >
                Open maps app
              </a>
              <a
                href={directionsUrl(place)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-10 items-center rounded-lg bg-[#167C80] px-3 text-sm font-semibold text-white"
              >
                Directions
              </a>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
