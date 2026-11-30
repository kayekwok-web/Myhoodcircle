"use client";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo } from "react";
import { MapContainer, Marker, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";
import type { FormPin } from "@/lib/activity-form";

const DEFAULT_CENTER: [number, number] = [52.5703, 1.1157];

function numberedIcon(n: number, first: boolean, active: boolean) {
  const size = active ? 34 : 28;
  const ring = active ? "box-shadow:0 0 0 4px rgba(242,140,91,.45),0 2px 6px rgba(0,0,0,.3)" : "box-shadow:0 2px 6px rgba(0,0,0,.3)";
  return L.divIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${first ? "#F28C5B" : "#167C80"};color:#fff;font:600 13px/${size - 4}px system-ui;text-align:center;border:2px solid #fff;${ring}">${n}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function ClickHandler({ onClick }: { onClick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onClick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

/** Re-centres when a point is added or a point is focused; leaves the map alone while points are dragged or renamed. */
function Follow({ pins, focus }: { pins: FormPin[]; focus: { index: number; n: number } | null }) {
  const map = useMap();
  const count = pins.length;
  const last = pins[count - 1];
  useEffect(() => {
    if (!last) return;
    map.setView([last.lat, last.lng], Math.max(map.getZoom(), 15));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, map]);
  useEffect(() => {
    const pin = focus ? pins[focus.index] : undefined;
    if (pin) map.setView([pin.lat, pin.lng], Math.max(map.getZoom(), 16));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus?.n, map]);
  return null;
}

export function PointsMap({
  pins,
  placing,
  onMapClick,
  onMove,
  activeIndex = null,
  onSelect,
  focus = null,
}: {
  pins: FormPin[];
  placing: boolean;
  onMapClick: (lat: number, lng: number) => void;
  onMove: (index: number, lat: number, lng: number) => void;
  activeIndex?: number | null;
  onSelect?: (index: number) => void;
  focus?: { index: number; n: number } | null;
}) {
  const center = useMemo<[number, number]>(
    () => (pins[0] ? [pins[0].lat, pins[0].lng] : DEFAULT_CENTER),
    // Only the initial centre matters; later moves are handled by <Follow>.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  return (
    <div
      className={`h-80 overflow-hidden rounded-2xl border ${placing ? "border-[#F28C5B] ring-2 ring-[#F28C5B]/40" : "border-[#D7E4E5]"}`}
      data-testid="points-map"
    >
      <MapContainer center={center} zoom={pins.length ? 15 : 13} className="h-full w-full" scrollWheelZoom>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler onClick={onMapClick} />
        <Follow pins={pins} focus={focus} />
        {pins.map((pin, i) => (
          <Marker
            key={i}
            position={[pin.lat, pin.lng]}
            icon={numberedIcon(i + 1, i === 0, i === activeIndex)}
            draggable
            eventHandlers={{
              click() {
                onSelect?.(i);
              },
              dragend(e) {
                const p = (e.target as L.Marker).getLatLng();
                onMove(i, p.lat, p.lng);
              },
            }}
          >
            {pin.label && <Tooltip direction="top">{pin.label}</Tooltip>}
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
