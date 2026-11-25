import { Gift, Heart, Trophy } from "lucide-react";
import Link from "next/link";

const categories = [
  "Good deeds",
  "Funny stories",
  "Quiet contributors",
] as const;

export function LocalBuzzAwards({
  compact = false,
}: {
  compact?: boolean;
}) {
  return (
    <section
      className={
        compact
          ? "space-y-3"
          : "space-y-3 rounded-2xl border border-[#D7E4E5] bg-white/90 p-4 shadow-[0_8px_24px_rgba(22,124,128,0.06)]"
      }
      aria-label="Local Buzz awards"
    >
      {!compact && (
        <header className="space-y-1">
          <p className="text-sm font-medium text-[#F28C5B]">Community direction</p>
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
            Votes &amp; awards
          </h2>
          <p className="text-sm text-[#5A6A6B]">
            Celebrate quiet local good — funniest, heartwarming, and the people
            who keep showing up.
          </p>
        </header>
      )}

      <div className={compact ? "grid gap-3" : "grid gap-3 sm:grid-cols-2"}>
        <article className="rounded-2xl border border-[#E3EEEE] bg-[#F0F7F7]/80 p-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[#E8F4F4] text-[#167C80]">
              <Heart className="size-4" />
            </span>
            <div>
              <h3 className="font-semibold text-[#14383A]">Monthly UK-wide vote</h3>
              <p className="mt-1 text-sm text-[#5A6A6B]">
                Vote for the funniest and most heartwarming Local Buzz stories.
                Recognition only — no prize.
              </p>
            </div>
          </div>
        </article>

        <article className="rounded-2xl border border-[#E3EEEE] bg-[#FFF8F3] p-4">
          <div className="flex items-start gap-3">
            <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[#FFF1E8] text-[#F28C5B]">
              <Trophy className="size-4" />
            </span>
            <div>
              <h3 className="font-semibold text-[#14383A]">
                Christmas annual award
              </h3>
              <p className="mt-1 text-sm text-[#5A6A6B]">
                Merchant-sponsored honour for quiet, long-term local
                contributors — the people who keep neighbourhoods kind.
              </p>
            </div>
          </div>
        </article>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#6B7C7D]">
          <Gift className="size-3.5" />
          Categories
        </span>
        {categories.map((label) => (
          <span
            key={label}
            className="rounded-full bg-[#E8F4F4] px-2.5 py-1 text-xs font-medium text-[#167C80]"
          >
            {label}
          </span>
        ))}
      </div>

      {compact && (
        <Link
          href="/local-buzz"
          className="inline-flex text-sm font-semibold text-[#167C80] hover:underline"
        >
          See Local Buzz stories &amp; awards
        </Link>
      )}
    </section>
  );
}
