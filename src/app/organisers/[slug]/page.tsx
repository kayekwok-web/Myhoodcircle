import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrganiserProfileView } from "@/components/coupon/OrganiserProfileView";
import { AppShell } from "@/components/layout/AppShell";
import { resolveOrganiser } from "@/lib/coupon-links";
import { ownHideWarningCount } from "@/lib/hide-warning";
import { organiserPath, organiserProfiles } from "@/lib/organisers";

export function generateStaticParams() {
  return organiserProfiles.map((o) => ({ slug: o.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = (await resolveOrganiser(slug))?.profile;
  if (!profile) return { title: "Organiser not found" };
  return {
    title: `${profile.name} | My Hood Circle`,
    description: (profile.bio || `Coupons from ${profile.name}`).slice(0, 160),
    alternates: { canonical: organiserPath(profile.slug) },
  };
}

export default async function OrganiserPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const found = await resolveOrganiser(slug);
  if (!found) notFound();
  const hiddenBy = await ownHideWarningCount(slug);
  return (
    <AppShell>
      <OrganiserProfileView
        profile={found.profile}
        coupons={found.coupons}
        hiddenBy={hiddenBy}
      />
    </AppShell>
  );
}
