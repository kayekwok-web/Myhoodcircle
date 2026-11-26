import { ExternalLink, Sparkles } from "lucide-react";
import Link from "next/link";
import { SAFE_LINK_REL, safeHttpUrl } from "@/lib/links";
import type { LocalBuzzPostWithDistance } from "@/lib/local-buzz";

export function LocalBuzzCard({ post }: { post: LocalBuzzPostWithDistance }) {
  const href = safeHttpUrl(post.sourceUrl);

  return (
    <article className="rounded-2xl border border-[#D7E4E5] bg-white/90 p-4 shadow-[0_8px_24px_rgba(22,124,128,0.06)]">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#E8F4F4] text-[#167C80]">
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-[family-name:var(--font-display)] text-lg font-bold leading-snug text-[#14383A]">
            <Link
              href={`/local-buzz/${post.id}`}
              data-testid={`buzz-${post.id}`}
              className="hover:text-[#167C80]"
            >
              {post.title}
            </Link>
          </h3>
          <p className="mt-1 text-sm text-[#5A6A6B]">
            {post.placeLabel}
            <span className="text-[#8A9A9B]"> · {post.distanceLabel}</span>
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#4A5C5D]">
            {post.blurb}
          </p>
          <Link
            href={`/local-buzz/${post.id}`}
            className="mt-3 mr-4 inline-flex min-h-10 items-center text-sm font-semibold text-[#167C80] hover:underline"
          >
            Read story
          </Link>
          {href && (
            <a
              href={href}
              target="_blank"
              rel={SAFE_LINK_REL}
              className="mt-3 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-[#167C80] hover:underline"
            >
              Full story on {post.sourceLabel}
              <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
