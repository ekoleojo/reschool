import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProfileClient } from "@/components/ProfileClient";
import { getSchoolProfile } from "@/lib/queries";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const school = getSchoolProfile(slug);
  if (!school) {
    return { title: "School Not Found" };
  }
  return {
    title: `${school.name} (URN ${school.urn}) — GCSE, A-Level, Ofsted & Admissions`,
    description: `Review ${school.name} in ${school.laName} (URN ${school.urn}): Attainment 8, A-Level results, admissions oversubscription, attendance, Ofsted/ISI inspection, and teacher workforce metrics.`,
  };
}

export default async function SchoolProfilePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const school = getSchoolProfile(slug);

  if (!school) {
    notFound();
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "School",
    name: school.name,
    identifier: school.urn,
    url: school.websiteUrl ?? undefined,
    address: {
      "@type": "PostalAddress",
      addressLocality: school.town ?? school.laName,
      postalCode: school.postcode,
      addressCountry: "GB",
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ProfileClient school={school} />
    </>
  );
}
