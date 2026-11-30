import { ExternalLink, Phone } from "lucide-react";
import { AGE_TAGS, FAMILY_FACILITIES, WHEELCHAIR_OPTIONS, priceLabel } from "@/lib/activity-spec";
import { safeHttpUrl } from "@/lib/links";
import { priceAndBookingLine, priceTagLabel } from "@/lib/price-rows";
import type { Activity } from "@/lib/types";

const heading = "mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]";

/** Price, booking, access, notes and the contact details the organiser chose to show. */
export function ActivityExtras({ activity }: { activity: Activity }) {
  const rows = activity.priceRows ?? [];
  const price = activity.priceRows || activity.bookingMode
    ? priceAndBookingLine(rows, activity.bookingMode ?? "drop_in")
    : activity.price
      ? priceLabel(activity.price)
      : "";
  const ages = AGE_TAGS.filter((t) => activity.ageTags?.includes(t.id)).map((t) => t.label);
  const wheelchair = WHEELCHAIR_OPTIONS.find((o) => o.id === activity.wheelchair && o.id !== "")?.label;
  const facilities = FAMILY_FACILITIES.filter((f) => activity.facilities?.includes(f.id)).map((f) => f.label);
  const booking = activity.bookingUrl ? safeHttpUrl(activity.bookingUrl) : null;
  const bookingPhone = activity.bookingPhone?.trim() || null;
  const contact = activity.contact;
  const contactLines = contact
    ? ([
        contact.name && ["Contact", contact.name],
        contact.phone && ["Phone", contact.phone],
        contact.email && ["Email", contact.email],
        contact.address && ["Address", contact.address],
        contact.website && ["Website", contact.website],
        ...(contact.links ?? []).map((l) => ["Link", l] as [string, string]),
      ].filter(Boolean) as Array<[string, string]>)
    : [];
  const quick = [price, ...ages, wheelchair, ...facilities].filter(Boolean) as string[];

  if (quick.length === 0 && !booking && !bookingPhone && !activity.notes && contactLines.length === 0 && rows.length === 0 && !activity.placeNotes) {
    return null;
  }

  return (
    <>
      {(quick.length > 0 || booking || bookingPhone) && (
        <section>
          <h2 className={heading}>Good to know</h2>
          {quick.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" data-testid="activity-quick-facts">
              {quick.map((q) => (
                <li key={q} className="rounded-full bg-[#E8F4F4] px-3 py-1 text-sm text-[#14383A]">
                  {q}
                </li>
              ))}
            </ul>
          )}
          {rows.length > 0 && (
            <ul className="mt-3 space-y-1 text-sm text-[#4A5C5D]" data-testid="price-rows">
              {rows.map((r, i) => {
                const who =
                  r.kind === "tag"
                    ? priceTagLabel(r.tag, r.otherLabel)
                    : r.ageMin === null && r.ageMax === null
                      ? "All ages"
                      : r.ageMax === null
                        ? `Age ${r.ageMin}+`
                        : r.ageMin === null
                          ? `Up to age ${r.ageMax}`
                          : r.ageMin === r.ageMax
                            ? `Age ${r.ageMin}`
                            : `Ages ${r.ageMin}–${r.ageMax}`;
                const amount = Number(r.price) > 0 ? `£${r.price}` : "Free";
                return (
                  <li key={i}>
                    <span className="font-medium text-[#14383A]">{who}:</span> {amount}
                    {r.remarks ? ` · ${r.remarks}` : ""}
                  </li>
                );
              })}
            </ul>
          )}
          {booking && (
            <a
              href={booking}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
            >
              Book <ExternalLink className="size-4" />
            </a>
          )}
          {bookingPhone && (
            <a
              href={`tel:${bookingPhone.replace(/[^\d+]/g, "")}`}
              className="mt-3 inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
            >
              <Phone className="size-4" /> Book on {bookingPhone}
            </a>
          )}
        </section>
      )}
      {activity.placeNotes && (
        <section>
          <h2 className={heading}>About the place</h2>
          <p className="text-sm text-[#4A5C5D]">{activity.placeNotes}</p>
        </section>
      )}
      {activity.notes && (
        <section>
          <h2 className={heading}>Additional notes</h2>
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#4A5C5D]">{activity.notes}</p>
        </section>
      )}
      {contactLines.length > 0 && (
        <section>
          <h2 className={heading}>Contact</h2>
          <dl className="space-y-1 text-sm text-[#4A5C5D]">
            {contactLines.map(([k, v]) => (
              <div key={k} className="flex gap-2">
                <dt className="w-16 shrink-0 text-[#6B7C7D]">{k}</dt>
                <dd className="min-w-0 break-words">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </>
  );
}
