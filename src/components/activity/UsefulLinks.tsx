import { ExternalLink, Globe, Map, Ticket, Info, Link2 } from "lucide-react";
import { linkLabel } from "@/lib/links";
import type { LinkType, UsefulLink } from "@/lib/types";

function iconFor(type: LinkType) {
  switch (type) {
    case "event_website":
      return Globe;
    case "event_map":
      return Map;
    case "booking":
      return Ticket;
    case "more_info":
      return Info;
    default:
      return Link2;
  }
}

export function UsefulLinks({ links }: { links: UsefulLink[] }) {
  if (links.length === 0) return null;

  return (
    <ul className="space-y-2">
      {links.map((link) => {
        const Icon = iconFor(link.type);
        return (
          <li key={link.id}>
            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-3 rounded-xl border border-[#E3EEEE] bg-white px-3 py-3 text-[#14383A] transition hover:border-[#167C80]/50 hover:bg-[#F7FBFA]"
            >
              <span className="inline-flex size-9 items-center justify-center rounded-full bg-[#E8F4F4] text-[#167C80]">
                <Icon className="size-4" />
              </span>
              <span className="flex-1 font-medium">{linkLabel(link)}</span>
              <ExternalLink className="size-4 text-[#6B7C7D]" />
            </a>
          </li>
        );
      })}
    </ul>
  );
}
