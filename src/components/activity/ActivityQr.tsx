"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";

export function ActivityQr({
  path,
  title,
}: {
  path: string;
  title: string;
}) {
  const [url, setUrl] = useState(path);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setUrl(`${window.location.origin}${path}`);
  }, [path]);

  async function copy() {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  }

  return (
    <div className="rounded-2xl border border-[#E3EEEE] bg-white p-4">
      <p className="font-[family-name:var(--font-display)] text-base font-bold text-[#14383A]">
        QR Code
      </p>
      <p className="mt-1 text-sm text-[#5A6A6B]">
        Stable MHC link for flyers and noticeboards — not a temporary source URL.
      </p>
      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <div className="rounded-xl border border-[#E3EEEE] bg-white p-3">
          <QRCodeSVG
            value={url}
            size={148}
            bgColor="#FFFFFF"
            fgColor="#14383A"
            level="M"
            title={`QR code for ${title}`}
          />
        </div>
        <div className="flex w-full flex-1 flex-col gap-2">
          <code className="break-all rounded-lg bg-[#F0F7F7] px-3 py-2 text-xs text-[#14383A]">
            {url}
          </code>
          <Button
            type="button"
            variant="outline"
            onClick={copy}
            className="border-[#167C80] text-[#167C80] hover:bg-[#E8F4F4]"
          >
            {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            {copied ? "Copied" : "Copy Activity Link"}
          </Button>
        </div>
      </div>
    </div>
  );
}
