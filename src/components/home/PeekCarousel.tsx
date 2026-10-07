"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

/**
 * Mobile horizontal discovery carousel:
 * one clear main card, softened peek of previous/next.
 * Optional trailing sentinel — landing on it after an intentional swipe
 * calls onContinueBeyond (e.g. open full Activities / Coupons).
 */
export function PeekCarousel<T>({
  items,
  getKey,
  renderItem,
  hasMore = false,
  onContinueBeyond,
  continueLabel = "More nearby",
  className,
}: {
  items: T[];
  getKey: (item: T, index: number) => string;
  renderItem: (item: T, index: number) => ReactNode;
  hasMore?: boolean;
  onContinueBeyond?: () => void;
  continueLabel?: string;
  className?: string;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<Array<HTMLDivElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const navigatedRef = useRef(false);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const slideCount = items.length + (hasMore ? 1 : 0);
  const sentinelIndex = hasMore ? items.length : -1;

  const updateActive = useCallback(() => {
    const root = scrollerRef.current;
    if (!root || slideCount === 0) return;
    const center = root.scrollLeft + root.clientWidth / 2;
    let best = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < slideCount; i++) {
      const slide = slideRefs.current[i];
      if (!slide) continue;
      const mid = slide.offsetLeft + slide.offsetWidth / 2;
      const dist = Math.abs(mid - center);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    setActiveIndex(best);
  }, [slideCount]);

  useEffect(() => {
    const root = scrollerRef.current;
    if (!root) return;

    const onScroll = () => {
      if (settleTimer.current) clearTimeout(settleTimer.current);
      updateActive();
      settleTimer.current = setTimeout(() => {
        updateActive();
      }, 80);
    };

    // Defer first measure until after layout.
    const frame = requestAnimationFrame(() => updateActive());
    root.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      root.removeEventListener("scroll", onScroll);
      if (settleTimer.current) clearTimeout(settleTimer.current);
    };
  }, [updateActive, slideCount]);

  useEffect(() => {
    if (
      !hasMore ||
      !onContinueBeyond ||
      activeIndex !== sentinelIndex ||
      navigatedRef.current
    ) {
      return;
    }
    // Only continue after the user intentionally settles on the "more" slide —
    // not merely because it peeked at the edge.
    const timer = setTimeout(() => {
      if (navigatedRef.current) return;
      navigatedRef.current = true;
      onContinueBeyond();
    }, 160);
    return () => clearTimeout(timer);
  }, [activeIndex, hasMore, onContinueBeyond, sentinelIndex]);

  if (items.length === 0) return null;

  return (
    <div className={cn("relative -mx-4", className)}>
      <div
        ref={scrollerRef}
        data-testid="peek-carousel"
        className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((item, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={getKey(item, index)}
              ref={(el) => {
                slideRefs.current[index] = el;
              }}
              data-active={isActive ? "true" : "false"}
              className={cn(
                "w-[82%] max-w-[22rem] shrink-0 snap-center transition-[filter,opacity,transform] duration-200",
                isActive
                  ? "z-10 scale-100 opacity-100 blur-0"
                  : "scale-[0.97] opacity-70 blur-[2px]",
              )}
            >
              {renderItem(item, index)}
            </div>
          );
        })}

        {hasMore && (
          <div
            ref={(el) => {
              slideRefs.current[sentinelIndex] = el;
            }}
            data-testid="peek-carousel-more"
            data-active={activeIndex === sentinelIndex ? "true" : "false"}
            className={cn(
              "flex w-[72%] max-w-[18rem] shrink-0 snap-center items-stretch transition-[filter,opacity,transform] duration-200",
              activeIndex === sentinelIndex
                ? "scale-100 opacity-100 blur-0"
                : "scale-[0.97] opacity-70 blur-[2px]",
            )}
          >
            <div className="flex w-full items-center justify-center rounded-2xl border border-dashed border-[#C9DADB] bg-white/60 px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#5A6A6B]">
                {continueLabel}
              </p>
            </div>
          </div>
        )}

        {/* Trailing spacer so the last real card can sit centred with a right peek */}
        <div className="w-4 shrink-0" aria-hidden />
      </div>
    </div>
  );
}
