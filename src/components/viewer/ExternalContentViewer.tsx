"use client";

import { ArrowLeft, ExternalLink, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { safeHttpUrl } from "@/lib/links";
import { cn } from "@/lib/utils";

export type ExternalContentType = "youtube" | "webpage";

export interface ExternalContentViewerProps {
  open: boolean;
  onClose: () => void;
  contentType: ExternalContentType;
  url: string;
  title: string;
  description?: string;
  /** Large labelled control, e.g. "Back to Activity" */
  backLabel?: string;
}

const emptySubscribe = () => () => {};

function toYouTubeEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    let id = "";
    if (u.hostname.includes("youtu.be")) {
      id = u.pathname.replace("/", "");
    } else if (u.hostname.includes("youtube.com")) {
      id = u.searchParams.get("v") ?? "";
      if (!id && u.pathname.startsWith("/embed/")) {
        id = u.pathname.split("/")[2] ?? "";
      }
    }
    if (!id) return null;
    return `https://www.youtube.com/embed/${id}?rel=0`;
  } catch {
    return null;
  }
}

/**
 * Reusable full-screen MHC viewer for YouTube embeds and external pages.
 * Prefer embedding; if blocked, explain and offer Open Original Website.
 */
export function ExternalContentViewer({
  open,
  onClose,
  contentType,
  url: rawUrl,
  title,
  description,
  backLabel = "Back",
}: ExternalContentViewerProps) {
  const url = safeHttpUrl(rawUrl) ?? "";
  const titleId = useId();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  const openExternal = useCallback(() => {
    window.open(url, "_blank", "noopener,noreferrer");
  }, [url]);

  if (!mounted || !open || !url) return null;

  return createPortal(
    <ViewerBody
      key={`${contentType}:${url}`}
      titleId={titleId}
      onClose={onClose}
      contentType={contentType}
      url={url}
      title={title}
      description={description}
      backLabel={backLabel}
      openExternal={openExternal}
    />,
    document.body,
  );
}

function ViewerBody({
  titleId,
  onClose,
  contentType,
  url,
  title,
  description,
  backLabel,
  openExternal,
}: {
  titleId: string;
  onClose: () => void;
  contentType: ExternalContentType;
  url: string;
  title: string;
  description?: string;
  backLabel: string;
  openExternal: () => void;
}) {
  const [embedBlocked, setEmbedBlocked] = useState(false);
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const loadedRef = useRef(false);
  const youtubeSrc =
    contentType === "youtube" ? toYouTubeEmbed(url) : null;

  useEffect(() => {
    if (contentType !== "webpage") return;
    loadedRef.current = false;
    const timer = window.setTimeout(() => {
      if (!loadedRef.current) setEmbedBlocked(true);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [contentType, url]);

  return (
    <div
      className="fixed inset-0 z-[80] flex flex-col bg-[#0F2A2C]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      data-testid="external-content-viewer"
    >
      <header className="flex flex-col gap-2 border-b border-white/10 bg-[#14383A] px-3 py-3 sm:px-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="viewer-back"
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568] sm:text-base"
            onClick={onClose}
          >
            <ArrowLeft className="size-5 shrink-0" />
            {backLabel}
          </button>
          <button
            type="button"
            aria-label="Close viewer"
            data-testid="viewer-close"
            className="ml-auto inline-flex size-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
            onClick={onClose}
          >
            <X className="size-6" strokeWidth={2.5} />
          </button>
        </div>
        <div className="min-w-0">
          <h2
            id={titleId}
            className="truncate text-base font-semibold text-white sm:text-lg"
          >
            {title}
          </h2>
          {description && (
            <p className="truncate text-sm text-white/70">{description}</p>
          )}
        </div>
      </header>

      <div className="relative flex min-h-0 flex-1 flex-col bg-[#F7FBFA]">
        {contentType === "youtube" && youtubeSrc && (
          <div className="flex flex-1 items-center justify-center p-3 sm:p-6">
            <div className="aspect-video w-full max-w-5xl overflow-hidden rounded-xl bg-black shadow-lg">
              <iframe
                title={title}
                src={youtubeSrc}
                className="h-full w-full"
                allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          </div>
        )}

        {contentType === "youtube" && !youtubeSrc && (
          <FallbackPanel
            message="This YouTube link could not be embedded."
            onOpen={openExternal}
          />
        )}

        {contentType === "webpage" && !embedBlocked && (
          <iframe
            title={title}
            src={url}
            className={cn(
              "h-full w-full flex-1 border-0 bg-white",
              !iframeLoaded && "opacity-0",
            )}
            sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox"
            referrerPolicy="no-referrer-when-downgrade"
            onLoad={() => {
              loadedRef.current = true;
              setIframeLoaded(true);
            }}
            onError={() => setEmbedBlocked(true)}
          />
        )}

        {contentType === "webpage" && embedBlocked && (
          <FallbackPanel
            message="This original webpage needs to open on its own website."
            detail="Some websites block embedding for security. You can open the original page in a new window — MHC will stay available behind it."
            onOpen={openExternal}
          />
        )}

        {contentType === "webpage" && !iframeLoaded && !embedBlocked && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-sm text-[#5A6A6B]">
            Loading original page…
          </div>
        )}
      </div>
    </div>
  );
}

function FallbackPanel({
  message,
  detail,
  onOpen,
}: {
  message: string;
  detail?: string;
  onOpen: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <p className="max-w-md font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
        {message}
      </p>
      {detail && <p className="max-w-md text-sm text-[#5A6A6B]">{detail}</p>}
      <button
        type="button"
        className="inline-flex min-h-12 items-center gap-2 rounded-full bg-[#167C80] px-5 text-base font-semibold text-white hover:bg-[#126568]"
        onClick={onOpen}
      >
        Open Original Website
        <ExternalLink className="size-4" />
      </button>
      <p className="max-w-sm text-xs text-[#8A9A9B]">
        This opens the organiser’s site in a new window so you can return to MHC
        easily.
      </p>
    </div>
  );
}

/** Hook-friendly controller for opening the viewer from any page. */
export function useExternalViewer() {
  const [state, setState] = useState<{
    open: boolean;
    contentType: ExternalContentType;
    url: string;
    title: string;
    description?: string;
  }>({
    open: false,
    contentType: "webpage",
    url: "",
    title: "",
  });

  const openViewer = useCallback(
    (opts: {
      contentType: ExternalContentType;
      url: string;
      title: string;
      description?: string;
    }) => {
      setState({ open: true, ...opts });
    },
    [],
  );

  const closeViewer = useCallback(() => {
    setState((s) => ({ ...s, open: false }));
  }, []);

  return { ...state, openViewer, closeViewer };
}
