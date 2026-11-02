"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { PromoBanner } from "@/lib/banners";
import { cn } from "@/lib/utils";

const AUTO_MS = 7000;

const toneClass: Record<PromoBanner["tone"], string> = {
  teal: "bg-[linear-gradient(135deg,#167C80_0%,#0F5C5F_100%)] text-white",
  orange: "bg-[linear-gradient(135deg,#F28C5B_0%,#D96B3A_100%)] text-white",
  cream: "bg-[linear-gradient(135deg,#FFF8F3_0%,#F0F7F7_100%)] text-[#14383A]",
};

export function BannerCarousel({ banners }: { banners: PromoBanner[] }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const interacting = useRef(false);

  const goTo = useCallback((i: number) => {
    const root = scrollerRef.current;
    if (!root) return;
    const slide = root.children[i] as HTMLElement | undefined;
    if (!slide) return;
    root.scrollTo({ left: slide.offsetLeft - 16, behavior: "smooth" });
    setIndex(i);
  }, []);

  useEffect(() => {
    if (paused || banners.length < 2) return;
    const id = window.setInterval(() => {
      if (interacting.current) return;
      setIndex((current) => {
        const next = (current + 1) % banners.length;
        goTo(next);
        return next;
      });
    }, AUTO_MS);
    return () => window.clearInterval(id);
  }, [paused, banners.length, goTo]);

  if (banners.length === 0) return null;

  return (
    <section aria-label="Nearby promotions" className="space-y-2">
      <div
        ref={scrollerRef}
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-0.5 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        onPointerDown={() => {
          interacting.current = true;
          setPaused(true);
        }}
        onPointerUp={() => {
          interacting.current = false;
        }}
        onTouchStart={() => {
          interacting.current = true;
          setPaused(true);
        }}
        onScroll={() => {
          const root = scrollerRef.current;
          if (!root) return;
          const center = root.scrollLeft + root.clientWidth / 2;
          let best = 0;
          let bestDist = Infinity;
          Array.from(root.children).forEach((child, i) => {
            const el = child as HTMLElement;
            const mid = el.offsetLeft + el.offsetWidth / 2;
            const d = Math.abs(mid - center);
            if (d < bestDist) {
              bestDist = d;
              best = i;
            }
          });
          setIndex(best);
        }}
      >
        {banners.map((banner) => (
          <Link
            key={banner.id}
            href={banner.href}
            className={cn(
              "relative w-[min(100%,28rem)] shrink-0 snap-center rounded-2xl p-5 shadow-md transition hover:brightness-[1.03] sm:w-[min(85%,32rem)]",
              toneClass[banner.tone],
            )}
            onFocus={() => setPaused(true)}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => {
              if (!interacting.current) setPaused(false);
            }}
          >
            {banner.sponsored && (
              <span className="mb-2 inline-block rounded-full bg-black/20 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide">
                Sponsored / Advertisement
              </span>
            )}
            <p className="font-[family-name:var(--font-display)] text-xl font-bold leading-snug">
              {banner.title}
            </p>
            <p
              className={cn(
                "mt-2 text-sm",
                banner.tone === "cream" ? "text-[#5A6A6B]" : "text-white/90",
              )}
            >
              {banner.subtitle}
            </p>
          </Link>
        ))}
      </div>
      {banners.length > 1 && (
        <div className="flex justify-center gap-1.5" aria-hidden>
          {banners.map((b, i) => (
            <button
              key={b.id}
              type="button"
              aria-label={`Go to banner ${i + 1}`}
              className={cn(
                "h-2 rounded-full transition-all",
                i === index ? "w-5 bg-[#167C80]" : "w-2 bg-[#C9DADB]",
              )}
              onClick={() => {
                setPaused(true);
                goTo(i);
              }}
            />
          ))}
        </div>
      )}
    </section>
  );
}
