import type { Metadata } from "next";
import { TrustsClient } from "@/components/TrustsClient";
import { getAllTrusts } from "@/lib/queries";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Multi-Academy Trusts (MAT) Intelligence Directory",
  description:
    "Compare England Multi-Academy Trusts across member secondary schools on Attainment 8, contextual value, attendance, teacher pay, PTR, and financial reserves.",
  alternates: { canonical: "/trusts" },
};

export default function TrustsDirectoryPage() {
  const trusts = getAllTrusts();
  return <TrustsClient trusts={trusts} />;
}
