import type { Metadata } from "next";
import { CompareClient } from "@/components/CompareClient";
import { getSchoolsByUrns, searchSchoolAutocomplete } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Compare England Secondary Schools Side-by-Side",
  description:
    "Compare up to 4 England secondary schools side-by-side on GCSE Attainment 8, A-Levels, Admissions, Attendance, Ofsted Report Cards, and Teacher Workforce data.",
  alternates: { canonical: "/compare" },
};

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ urns?: string }>;
}) {
  const sp = await searchParams;
  const urnsRaw = sp.urns ?? "";
  const urnList = urnsRaw === "empty" ? [] : urnsRaw.split(",").filter(Boolean);
  const schools = urnList.length > 0 ? getSchoolsByUrns(urnList) : [];
  const initialOptions = searchSchoolAutocomplete("", 25);

  return (
    <CompareClient
      initialSchools={schools}
      initialOptions={initialOptions}
      hadUrlParams={urnsRaw !== ""}
    />
  );
}
