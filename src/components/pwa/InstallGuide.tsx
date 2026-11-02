"use client";

import { Share, Smartphone, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

type Platform = "ios" | "android" | "desktop" | "unknown";

function detectPlatform(): Platform {
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIos) return "ios";
  if (/Android/i.test(ua)) return "android";
  return "desktop";
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    ("standalone" in window.navigator &&
      Boolean(
        (window.navigator as Navigator & { standalone?: boolean }).standalone,
      ))
  );
}

const emptySubscribe = () => () => {};

/**
 * Optional, dismissible install tips — never required to use MHC.
 */
export function InstallGuide({ className }: { className?: string }) {
  const platform = useSyncExternalStore(
    emptySubscribe,
    detectPlatform,
    () => "desktop" as Platform,
  );
  const standalone = useSyncExternalStore(
    emptySubscribe,
    isStandalone,
    () => true,
  );
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<{
    prompt: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    if (sessionStorage.getItem("mhc-pwa-guide-dismissed") === "1") {
      queueMicrotask(() => setDismissed(true));
    }
    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  if (standalone || dismissed) return null;

  function dismiss() {
    sessionStorage.setItem("mhc-pwa-guide-dismissed", "1");
    setDismissed(true);
    setOpen(false);
  }

  return (
    <div
      className={cn(
        "rounded-2xl border border-[#D7E4E5] bg-white/90 p-3 shadow-[0_6px_18px_rgba(22,124,128,0.06)]",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#E8F4F4] text-[#167C80]">
          <Smartphone className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[#14383A]">
            Add MHC to your Home Screen
          </p>
          <p className="mt-1 text-sm text-[#5A6A6B]">
            Optional — the website works the same in your browser. Installing
            can make it easier to open later.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className="min-h-11 rounded-full bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? "Hide guide" : "Show simple guide"}
            </button>
            {deferredPrompt && (
              <button
                type="button"
                className="min-h-11 rounded-full border border-[#167C80] px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
                onClick={() => {
                  void deferredPrompt.prompt();
                }}
              >
                Install app
              </button>
            )}
            <button
              type="button"
              className="min-h-11 rounded-full px-3 text-sm font-medium text-[#6B7C7D] underline"
              onClick={dismiss}
            >
              Not now
            </button>
          </div>

          {open && (
            <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-[#4A5C5D]">
              {platform === "ios" && (
                <>
                  <li>
                    Tap the <Share className="inline size-4 text-[#167C80]" />{" "}
                    <strong>Share</strong> button in Safari.
                  </li>
                  <li>
                    Scroll and tap <strong>Add to Home Screen</strong>.
                  </li>
                  <li>
                    Tap <strong>Add</strong>. My Hood Circle will appear like an
                    app icon.
                  </li>
                </>
              )}
              {platform === "android" && (
                <>
                  <li>
                    Tap the browser menu (⋮) and choose{" "}
                    <strong>Install app</strong> or{" "}
                    <strong>Add to Home screen</strong>.
                  </li>
                  <li>
                    Confirm <strong>Install</strong> / <strong>Add</strong>.
                  </li>
                </>
              )}
              {(platform === "desktop" || platform === "unknown") && (
                <>
                  <li>
                    In Chrome or Edge, open the browser menu and choose{" "}
                    <strong>Install My Hood Circle</strong> (or the install icon
                    in the address bar).
                  </li>
                  <li>
                    Confirm install. MHC opens in its own window — still the
                    same website.
                  </li>
                </>
              )}
            </ol>
          )}
        </div>
        <button
          type="button"
          aria-label="Dismiss install tip"
          className="inline-flex size-10 items-center justify-center rounded-lg text-[#6B7C7D] hover:bg-[#F0F7F7]"
          onClick={dismiss}
        >
          <X className="size-5" />
        </button>
      </div>
    </div>
  );
}
