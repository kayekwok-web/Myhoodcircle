"use client";

import { ExternalLink } from "lucide-react";
import {
  ExternalContentViewer,
  useExternalViewer,
} from "@/components/viewer/ExternalContentViewer";
import { linkLabel, safeHttpUrl } from "@/lib/links";
import type { UsefulLink } from "@/lib/types";

export function ActivitySourcePanel({
  activityName,
  organisationName,
  links: allLinks,
}: {
  activityName: string;
  organisationName: string;
  links: UsefulLink[];
}) {
  const links = allLinks.flatMap((link) => {
    const url = safeHttpUrl(link.url);
    return url ? [{ ...link, url }] : [];
  });
  const viewer = useExternalViewer();
  const primary =
    links.find((l) => l.type === "event_website") ??
    links.find((l) => l.type === "more_info") ??
    links[0];

  function openLink(link: UsefulLink) {
    viewer.openViewer({
      contentType: "webpage",
      url: link.url,
      title: linkLabel(link),
      description: `Original source for ${activityName}`,
    });
  }

  return (
    <>
      <section className="space-y-3 rounded-2xl border border-[#E3EEEE] bg-white p-4">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
          Original source
        </h2>
        <p className="text-sm text-[#4A5C5D]">
          Organised by <strong>{organisationName}</strong>. MHC shows the useful
          details here so you don’t have to leave unless you want the organiser’s
          full page.
        </p>
        {primary ? (
          <button
            type="button"
            className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#167C80] px-4 text-base font-semibold text-white hover:bg-[#126568] sm:w-auto"
            onClick={() => openLink(primary)}
          >
            View Original Source
            <ExternalLink className="size-4" />
          </button>
        ) : (
          <p className="text-sm text-[#8A9A9B]">No external source link yet.</p>
        )}
      </section>

      {links.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Useful links
          </h2>
          <ul className="space-y-2">
            {links.map((link) => (
              <li key={link.id}>
                <button
                  type="button"
                  onClick={() => openLink(link)}
                  className="flex w-full items-center gap-3 rounded-xl border border-[#E3EEEE] bg-white px-3 py-3 text-left text-[#14383A] transition hover:border-[#167C80]/50 hover:bg-[#F7FBFA]"
                >
                  <span className="flex-1 font-medium">{linkLabel(link)}</span>
                  <ExternalLink className="size-4 text-[#6B7C7D]" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <ExternalContentViewer
        open={viewer.open}
        onClose={viewer.closeViewer}
        contentType={viewer.contentType}
        url={viewer.url}
        title={viewer.title}
        description={viewer.description}
        backLabel="Back to Activity"
      />
    </>
  );
}
