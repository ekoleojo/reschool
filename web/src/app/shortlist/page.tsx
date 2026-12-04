import type { Metadata } from "next";
import { ShortlistClient } from "@/components/ShortlistClient";

export const metadata: Metadata = {
  title: "My School Shortlist & Tour / Interview Notes",
  description:
    "Track shortlisted England secondary schools, open evening dates, recruitment interview notes, and checklists.",
};

export default function ShortlistPage() {
  return <ShortlistClient />;
}
