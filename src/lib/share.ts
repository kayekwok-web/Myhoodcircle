export type ShareStatus = "shared" | "copied" | "manual" | "cancelled";

export type ShareEnv = {
  origin: string;
  share?: (data: { title: string; text: string; url: string }) => Promise<void>;
  writeText?: (text: string) => Promise<void>;
  /** Select-and-copy through a hidden field; returns whether it worked. */
  legacyCopy?: (text: string) => boolean;
  /** Last resort: show the link so it can be copied by hand. */
  prompt?: (message: string, value: string) => void;
};

/** Always the site's own absolute URL, never a relative or third-party one. */
export function absoluteUrl(path: string, origin: string): string {
  return new URL(path.startsWith("/") ? path : `/${path}`, origin).toString();
}

export const SHARE_NOTES: Record<ShareStatus, string | null> = {
  shared: "Shared",
  copied: "Link copied",
  manual: "Copy the link shown",
  cancelled: null,
};

/**
 * Native share sheet when available, else the clipboard, else select-and-copy,
 * else a prompt showing the link. Cancelling the share sheet does nothing more.
 */
export async function shareLink(
  input: { title: string; path: string },
  env: ShareEnv = browserShareEnv(),
): Promise<{ status: ShareStatus; url: string }> {
  const url = absoluteUrl(input.path, env.origin);
  if (env.share) {
    try {
      await env.share({ title: input.title, text: input.title, url });
      return { status: "shared", url };
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return { status: "cancelled", url };
      }
    }
  }
  try {
    if (env.writeText) {
      await env.writeText(url);
      return { status: "copied", url };
    }
  } catch {
    /* fall through */
  }
  if (env.legacyCopy?.(url)) return { status: "copied", url };
  env.prompt?.("Copy this link", url);
  return { status: "manual", url };
}

export function browserShareEnv(): ShareEnv {
  return {
    origin: window.location.origin,
    share:
      typeof navigator.share === "function"
        ? (data) => navigator.share(data)
        : undefined,
    writeText: navigator.clipboard?.writeText
      ? (text) => navigator.clipboard.writeText(text)
      : undefined,
    legacyCopy: (text) => {
      const field = document.createElement("textarea");
      field.value = text;
      field.setAttribute("readonly", "");
      field.style.cssText = "position:fixed;top:0;left:0;opacity:0";
      document.body.appendChild(field);
      field.select();
      field.setSelectionRange(0, text.length);
      try {
        return document.execCommand("copy");
      } catch {
        return false;
      } finally {
        field.remove();
      }
    },
    prompt: (message, value) => {
      window.prompt(message, value);
    },
  };
}
