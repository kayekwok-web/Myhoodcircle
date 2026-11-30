import {
  Accessibility,
  Bus,
  DoorOpen,
  Flag,
  MapPin,
  Mic,
  Palette,
  ParkingCircle,
  Store,
  Toilet,
  TreePine,
} from "lucide-react";
import type { PlaceType } from "@/lib/types";
import { cn } from "@/lib/utils";

const meta: Record<
  PlaceType,
  { label: string; className: string; Icon: typeof MapPin }
> = {
  parking: {
    label: "Parking",
    className: "bg-[#2B6CB0] text-white font-bold",
    Icon: ParkingCircle,
  },
  shuttle: {
    label: "Shuttle",
    className: "bg-[#2F855A] text-white",
    Icon: Bus,
  },
  entrance: {
    label: "Entrance",
    className: "bg-[#167C80] text-white",
    Icon: DoorOpen,
  },
  meeting: {
    label: "Meeting point",
    className: "bg-[#E53E3E] text-white",
    Icon: MapPin,
  },
  parade_start: {
    label: "Parade start",
    className: "bg-[#DD6B20] text-white",
    Icon: Flag,
  },
  parade_finish: {
    label: "Parade finish",
    className: "bg-[#C05621] text-white",
    Icon: Flag,
  },
  toilet: {
    label: "Toilets",
    className: "bg-[#4A5568] text-white",
    Icon: Toilet,
  },
  trail: {
    label: "Trail point",
    className: "bg-[#276749] text-white",
    Icon: TreePine,
  },
  artwork: {
    label: "Artwork",
    className: "bg-[#805AD5] text-white",
    Icon: Palette,
  },
  accessible_entrance: {
    label: "Accessible entrance",
    className: "bg-[#167C80] text-white",
    Icon: Accessibility,
  },
  stage: {
    label: "Stage",
    className: "bg-[#B83280] text-white",
    Icon: Mic,
  },
  stall: {
    label: "Stall",
    className: "bg-[#B7791F] text-white",
    Icon: Store,
  },
  wheelchair_viewing: {
    label: "Wheelchair viewing area",
    className: "bg-[#2B6CB0] text-white",
    Icon: Accessibility,
  },
  other: {
    label: "Location",
    className: "bg-[#718096] text-white",
    Icon: MapPin,
  },
};

export function placeTypeLabel(type: PlaceType): string {
  return meta[type].label;
}

export function PlaceIcon({
  type,
  className,
  size = "md",
}: {
  type: PlaceType;
  className?: string;
  size?: "sm" | "md";
}) {
  const { Icon, className: tone, label } = meta[type];
  return (
    <span
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full shadow-sm",
        size === "sm" ? "size-8" : "size-10",
        tone,
        className,
      )}
    >
      {type === "parking" ? (
        <span className={size === "sm" ? "text-sm" : "text-base"}>P</span>
      ) : (
        <Icon
          className={size === "sm" ? "size-4" : "size-5"}
          strokeWidth={2.25}
        />
      )}
    </span>
  );
}
