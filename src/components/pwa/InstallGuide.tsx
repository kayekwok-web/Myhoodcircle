"use client";

import { Share, Smartphone, X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

type Env =
  | "ios-safari"
  | "ios-other"
  | "android"
  | "mac-safari"
  | "desktop-chromium"
  | "desktop-other";

function detectEnv(): Env {
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIos) {
    const inAppOrOtherBrowser =
      /CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|FBAN|FBAV|Instagram|Line\//.test(ua) ||
      !/Safari\//.test(ua);
    return inAppOrOtherBrowser ? "ios-other" : "ios-safari";
  }
  if (/Android/i.test(ua)) return "android";
  if (/Chrome|Chromium|CriOS|Edg\//.test(ua)) return "desktop-chromium";
  if (/Safari\//.test(ua) && !/Firefox|OPR/.test(ua)) return "mac-safari";
  return "desktop-other";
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

function ShareIcon() {
  return <Share className="inline size-4 text-[#167C80]" />;
}

function Steps({ env }: { env: Env }) {
  switch (env) {
    case "ios-safari":
      return (
        <>
          <ShareIcon /> Share, Add to Home Screen
        </>
      );
    case "ios-other":
      return (
        <>
          Safari: <ShareIcon /> Share, Add to Home Screen
        </>
      );
    case "android":
    case "desktop-chromium":
      return <>Menu, Install</>;
    case "mac-safari":
      return (
        <>
          <ShareIcon /> Share, Add to Dock
        </>
      );
    default:
      return null;
  }
}

export function InstallGuide({ className }: { className?: string }) {
  const env = useSyncExternalStore(
    emptySubscribe,
    detectEnv,
    () => "desktop-other" as Env,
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

  if (standalone || dismissed || env === "desktop-other") return null;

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
            Add to Home Screen
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              data-testid="install-guide-toggle"
              className="min-h-11 rounded-full bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? "Hide steps" : "Show steps"}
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
            <p
              data-testid="install-guide-steps"
              data-env={env}
              className="mt-3 text-sm text-[#4A5C5D]"
            >
              <Steps env={env} />
            </p>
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
