"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type Item = { id: string; slug: string; name: string; summary: string; read: boolean; createdAt: string };

/** Changes and cancellations for activities the user saved. */
export function NotificationsSection() {
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    void fetch("/api/notifications", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { notifications?: Item[] }) => setItems(data.notifications ?? []))
      .catch(() => setItems([]));
  }, []);

  if (items === null) return null;
  const unread = items.filter((i) => !i.read).length;

  async function markAllRead() {
    const res = await fetch("/api/notifications", { method: "POST" });
    if (res.ok) setItems((list) => (list ?? []).map((i) => ({ ...i, read: true })));
  }

  return (
    <section aria-label="Notifications" className="space-y-3 rounded-2xl border border-[#E3EEEE] bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-[#14383A]">
          Notifications{unread > 0 ? ` (${unread} new)` : ""}
        </h2>
        {unread > 0 && (
          <Button type="button" variant="outline" size="sm" onClick={() => void markAllRead()}>
            Mark all as read
          </Button>
        )}
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-[#5A6A6B]">
          Nothing yet. When an activity you saved changes time or place, or is cancelled, you will see it here.
        </p>
      ) : (
        <ul className="divide-y divide-[#E3EEEE]">
          {items.map((i) => (
            <li key={i.id} className="py-2 text-sm">
              <Link
                href={`/activities/${i.slug}`}
                className={i.read ? "text-[#14383A] hover:underline" : "font-semibold text-[#14383A] hover:underline"}
              >
                {i.name || "An activity you saved"}
              </Link>
              <p className="text-[#5A6A6B]">{i.summary}</p>
              <p className="text-xs text-[#8A9A9B]">
                {new Date(i.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
