/** Opens the native share sheet, else copies the link. Returns a short status note. */
export async function shareLink(input: {
  title: string;
  path: string;
}): Promise<string> {
  const url = `${window.location.origin}${input.path}`;
  if (navigator.share) {
    try {
      await navigator.share({ title: input.title, text: input.title, url });
      return "Shared";
    } catch {
      /* cancelled — fall through to copy */
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    return "Link copied";
  } catch {
    window.open(url, "_blank", "noopener,noreferrer");
    return "Opened link";
  }
}
