import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OrganiserProfileView } from "@/components/coupon/OrganiserProfileView";
import { AppShell } from "@/components/layout/AppShell";
import {
  getOrganiserBySlug,
  organiserPath,
  organiserProfiles,
} from "@/lib/organisers";

export function generateStaticParams() {
  return organiserProfiles.map((o) => ({ slug: o.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const profile = getOrganiserBySlug(slug);
  if (!profile) return { title: "Organiser not found" };
  return {
    title: `${profile.name} | My Hood Circle`,
    description: profile.bio.slice(0, 160),
    alternates: { canonical: organiserPath(profile.slug) },
  };
}

export default async function OrganiserPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const profile = getOrganiserBySlug(slug);
  if (!profile) notFound();
  return (
    <AppShell>
      <OrganiserProfileView profile={profile} />
    </AppShell>
  );
}
