import { ExternalLink, Sparkles } from "lucide-react";
import type { LocalBuzzPostWithDistance } from "@/lib/local-buzz";

function safeHttpUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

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
            {post.title}
          </h3>
          <p className="mt-1 text-sm text-[#5A6A6B]">
            {post.placeLabel}
            <span className="text-[#8A9A9B]"> · {post.distanceLabel}</span>
          </p>
          <p className="mt-2 text-sm leading-relaxed text-[#4A5C5D]">
            {post.blurb}
          </p>
          {href && (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-[#167C80] hover:underline"
            >
              Read on {post.sourceLabel}
              <ExternalLink className="size-3.5" />
            </a>
          )}
        </div>
      </div>
    </article>
  );
}
