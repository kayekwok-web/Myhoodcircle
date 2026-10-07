import { notFound } from "next/navigation";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { activities, activityPath, organisations } from "@/lib/data";
import {
  formatAgeLabel,
  formatOccurrenceLabel,
  formatRepeatLabel,
} from "@/lib/filters";

export default async function ManagePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const org = organisations.find((o) => o.managementToken === token);
  if (!org) notFound();

  const orgActivities = activities.filter(
    (a) => a.organisationId === org.id && a.status !== "archived",
  );

  return (
    <AppShell>
      <div className="space-y-5">
        <Logo />
        <header>
          <p className="text-sm font-medium text-[#F28C5B]">Organisation link</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            {org.name}
          </h1>
          <p className="mt-2 text-sm text-[#5A6A6B]">
            Low-friction management — no password required for free activity
            updates. This link is unique, revocable and resettable via{" "}
            {org.email}.
          </p>
        </header>

        <div className="flex flex-wrap gap-2">
          <Button className="bg-[#167C80] hover:bg-[#126568]">
            Confirm all activities
          </Button>
          <Link
            href="/share"
            className="inline-flex h-8 items-center justify-center rounded-lg border border-[#167C80] px-2.5 text-sm font-medium text-[#167C80] hover:bg-[#E8F4F4]"
          >
            Add to my account
          </Link>
        </div>

        <ul className="space-y-3">
          {orgActivities.map((activity) => (
            <li
              key={activity.id}
              className="rounded-2xl border border-[#E3EEEE] bg-white p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold text-[#14383A]">
                    {activity.name}
                  </h2>
                  <p className="mt-1 text-sm text-[#4A5C5D]">
                    {[
                      formatAgeLabel(activity),
                      formatOccurrenceLabel(activity),
                      formatRepeatLabel(activity),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                </div>
                <span className="rounded-full bg-[#E8F4F4] px-2.5 py-1 text-xs font-medium capitalize text-[#167C80]">
                  {activity.status}
                </span>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" className="bg-[#167C80] hover:bg-[#126568]">
                  Confirm
                </Button>
                <Link
                  href={activityPath(activity)}
                  className="inline-flex h-7 items-center justify-center rounded-lg border border-[#D7E4E5] px-2.5 text-[0.8rem] font-medium hover:bg-[#F0F7F7]"
                >
                  Edit / view
                </Link>
                <Button size="sm" variant="ghost" className="text-[#8A9A9B]">
                  Stop / archive
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
