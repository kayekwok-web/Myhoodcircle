"use client";

import { ChevronLeft, Smartphone } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  browserOptions,
  detectBrowser,
  stepsForPick,
  BROWSER_NAMES,
  type Browser,
  type Platform,
} from "@/lib/install-guide";
import { cn } from "@/lib/utils";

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
 * One button. It opens a dialog listing browsers; the visitor picks theirs
 * (the detected one is listed first and marked, but never chosen for them)
 * and sees that browser's steps, with Back to the list and Close.
 */
export function InstallGuide({ className }: { className?: string }) {
  const detectedKey = useSyncExternalStore(
    emptySubscribe,
    () => {
      const d = detectBrowser(window.navigator.userAgent, {
        platform: window.navigator.platform,
        maxTouchPoints: window.navigator.maxTouchPoints,
      });
      return `${d.platform}:${d.browser}`;
    },
    () => "desktop:chrome",
  );
  const [platform, detectedBrowser] = detectedKey.split(":") as [Platform, Browser];
  const standalone = useSyncExternalStore(emptySubscribe, isStandalone, () => true);

  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<Browser | null>(null);
  const [deferredPrompt, setDeferredPrompt] = useState<{
    prompt: () => Promise<void>;
  } | null>(null);

  useEffect(() => {
    const onBip = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener("beforeinstallprompt", onBip);
    return () => window.removeEventListener("beforeinstallprompt", onBip);
  }, []);

  if (standalone) return null;

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (!next) setPicked(null);
  }

  const options = browserOptions({ platform, browser: detectedBrowser });

  return (
    <div className={className}>
      <button
        type="button"
        data-testid="install-guide-open"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#167C80] bg-white px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
      >
        <Smartphone className="size-4" />
        Add to Home Screen
      </button>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent data-testid="install-guide-dialog" showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Add to Home Screen</DialogTitle>
            <DialogDescription>
              {picked ? BROWSER_NAMES[picked] : "Pick your browser."}
            </DialogDescription>
          </DialogHeader>

          {picked ? (
            <div className="space-y-4" data-testid="install-guide-steps" data-browser={picked} data-platform={platform}>
              <p className="text-base font-medium text-[#14383A]">
                {stepsForPick(platform, picked)}
              </p>
              {deferredPrompt && picked === detectedBrowser && (
                <Button
                  type="button"
                  className="h-11 bg-[#167C80] hover:bg-[#126568]"
                  onClick={() => void deferredPrompt.prompt()}
                >
                  Install app
                </Button>
              )}
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="install-guide-back"
                  onClick={() => setPicked(null)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
                >
                  <ChevronLeft className="size-4" />
                  Back
                </button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => onOpenChange(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <ul className="space-y-2" data-testid="install-guide-list">
                {options.map((o) => (
                  <li key={o.browser}>
                    <button
                      type="button"
                      data-testid={`install-browser-${o.browser}`}
                      data-detected={o.detected}
                      onClick={() => setPicked(o.browser)}
                      className={cn(
                        "flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border px-3 text-left text-sm font-semibold text-[#14383A] hover:bg-[#F0F7F7]",
                        o.detected
                          ? "border-[#167C80] bg-[#E8F4F4]"
                          : "border-[#D7E4E5] bg-white",
                      )}
                    >
                      {o.name}
                      {o.detected && (
                        <span className="text-xs font-medium text-[#167C80]">
                          Your browser
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
              <div className="flex justify-end">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  onClick={() => onOpenChange(false)}
                >
                  Close
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
