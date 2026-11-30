import { escapeHtml } from "./mail-templates.ts";

/** A small standalone page for email links (verify, unsubscribe). */
export function htmlPage(title: string, bodyHtml: string, status = 200): Response {
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>${escapeHtml(title)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:480px;margin:12vh auto;padding:0 20px;color:#0f172a;line-height:1.5}
h1{font-size:20px}button,a.btn{background:#0f766e;color:#fff;border:0;border-radius:8px;padding:10px 16px;font-size:16px;cursor:pointer;text-decoration:none;display:inline-block}</style>
</head><body><h1>${escapeHtml(title)}</h1>${bodyHtml}</body></html>`;
  return new Response(page, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}
