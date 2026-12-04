import type { Metadata } from "next";
import { CompareClient } from "@/components/CompareClient";
import { getSchoolsByUrns, searchSchools } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Compare England Secondary Schools Side-by-Side",
  description:
    "Compare up to 4 England secondary schools side-by-side on GCSE Attainment 8, A-Levels, Admissions, Attendance, Ofsted Report Cards, and Teacher Workforce data.",
};

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ urns?: string }>;
}) {
  const sp = await searchParams;
  const urnsRaw = sp.urns ?? "";
  const urnList = urnsRaw.split(",").filter(Boolean);
  const schools = urnList.length > 0 ? getSchoolsByUrns(urnList) : [];

  const { schools: allSchools } = searchSchools({});
  const options = allSchools.map((s) => ({
    urn: s.urn,
    name: s.name,
    laName: s.laName,
    sector: s.sector,
  }));

  return (
    <CompareClient
      initialSchools={schools}
      allSchoolOptions={options}
      hadUrlParams={urnList.length > 0}
    />
  );
}
