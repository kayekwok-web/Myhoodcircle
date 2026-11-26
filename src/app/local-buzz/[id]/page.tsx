import { ExternalLink, MapPin, Sparkles } from "lucide-react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ActivityBackLink } from "@/components/activity/ActivityBackLink";
import { AppShell } from "@/components/layout/AppShell";
import {
  getLocalBuzzPost,
  localBuzzPosts,
  RETIRED_LOCAL_BUZZ_IDS,
} from "@/lib/local-buzz";
import { SAFE_LINK_REL, safeHttpUrl } from "@/lib/links";

/** Every story is public and comes from our own data, so these pages are static. */
export function generateStaticParams() {
  return localBuzzPosts.map((p) => ({ id: p.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const post = getLocalBuzzPost(id);
  if (!post) return { title: "Story not found" };
  return {
    title: `${post.title} | Local Buzz`,
    description: post.blurb.slice(0, 160),
  };
}

export default async function LocalBuzzStoryPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const post = getLocalBuzzPost(id);
  if (!post) {
    if (RETIRED_LOCAL_BUZZ_IDS.includes(id)) redirect("/local-buzz");
    notFound();
  }
  const href = safeHttpUrl(post.sourceUrl);

  return (
    <AppShell>
      <article className="mx-auto max-w-3xl space-y-5">
        <ActivityBackLink label="Back to Local Buzz" fallbackHref="/local-buzz" />

        <header className="space-y-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[#167C80]">
            <Sparkles className="size-4" />
            Local Buzz
          </p>
          <h1 className="break-words font-[family-name:var(--font-display)] text-3xl font-bold leading-tight text-[#14383A]">
            {post.title}
          </h1>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-[#5A6A6B]">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4" />
              {post.placeLabel}
            </span>
            <span>Source: {post.sourceLabel}</span>
          </p>
        </header>

        <p
          data-testid="story-summary"
          className="text-base leading-relaxed text-[#14383A]"
        >
          {post.blurb}
        </p>

        <section className="space-y-2 rounded-2xl border border-[#E3EEEE] bg-white p-4">
          <p className="text-sm text-[#4A5C5D]">
            This summary is yours to read without registering or signing in.
            The full story is on {post.sourceLabel}, which may ask you to
            register.
          </p>
          {href && (
            <a
              href={href}
              target="_blank"
              rel={SAFE_LINK_REL}
              data-testid="story-source-link"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
            >
              Read the full story
              <ExternalLink className="size-4" />
            </a>
          )}
        </section>
      </article>
    </AppShell>
  );
}
