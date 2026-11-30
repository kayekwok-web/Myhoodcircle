import { Briefcase, Building2, HeartHandshake, Landmark, Music, User, Users, type LucideIcon } from "lucide-react";
import { ORGANISER_KIND_LABELS, type OrganiserKind } from "@/lib/organiser-types";

const ICONS: Record<OrganiserKind, LucideIcon> = {
  government: Landmark,
  business: Briefcase,
  charity: HeartHandshake,
  community: Users,
  performer: Music,
  other: Building2,
  myself: User,
};

export function KindIcon({ kind, className }: { kind: string; className?: string }) {
  const known = kind in ICONS;
  const Icon = known ? ICONS[kind as OrganiserKind] : User;
  const label = known ? ORGANISER_KIND_LABELS[kind as OrganiserKind] : "Organiser";
  return <Icon className={className ?? "size-4"} aria-label={label} role="img" />;
}
