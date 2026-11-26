"use client";

import { useMemo } from "react";
import { LocalBuzzAwards } from "@/components/buzz/LocalBuzzAwards";
import { LocalBuzzCard } from "@/components/buzz/LocalBuzzCard";
import { AppShell } from "@/components/layout/AppShell";
import {
  LOCAL_BUZZ_ORIGIN,
  localBuzzPosts,
  sortLocalBuzzNearest,
} from "@/lib/local-buzz";
import { useDiscoveryFilters } from "@/store/discovery-filters";

export default function LocalBuzzPage() {
  const where = useDiscoveryFilters((s) => s.filters.where);
  const origin = where ?? LOCAL_BUZZ_ORIGIN;
  const posts = useMemo(
    () => sortLocalBuzzNearest(localBuzzPosts, where),
    [where],
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <header>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Local Buzz
          </h1>
          <p className="mt-2 text-sm text-[#5A6A6B]">
            Feel-good UK stories, nearest first from{" "}
            {origin.label.split(",")[0]}. Vote monthly for funniest and
            heartwarming — and look out for the Christmas award for quiet local
            good.
          </p>
        </header>

        <LocalBuzzAwards />

        <section className="space-y-3" aria-label="Local Buzz stories">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
            Stories near you
          </h2>
          <ol className="space-y-3">
            {posts.map((post, index) => (
              <li key={post.id}>
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-[#8A9A9B]">
                  {index + 1} of {posts.length}
                </p>
                <LocalBuzzCard post={post} />
              </li>
            ))}
          </ol>
        </section>
      </div>
    </AppShell>
  );
}
