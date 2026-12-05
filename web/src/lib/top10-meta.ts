import type { SchoolSummary } from "./types";

export type Top10CategoryId =
  | "gcse"
  | "contextual"
  | "alevel"
  | "ofsted"
  | "attendance"
  | "exclusions"
  | "admissions"
  | "inclusion"
  | "parent_view"
  | "teacher_pay"
  | "class_size"
  | "destinations";

export interface Top10CategoryMeta {
  id: Top10CategoryId;
  label: string;
  shortLabel: string;
  group: "Academics" | "Climate & Inspection" | "Admissions & Inclusion" | "Workforce";
  description: string;
  accentColor: string;
  softBg: string;
  unit: string;
  higherIsBetter: boolean;
  benchmarkValue: number | null;
  benchmarkLabel: string | null;
  maxScale?: number;
}

export interface Top10Entry {
  rank: number;
  metricValue: number;
  metricFormatted: string;
  secondaryMetric: string;
  school: SchoolSummary;
}

export interface Top10Response {
  category: Top10CategoryId;
  entries: Top10Entry[];
  totalEligible: number;
  resolvedPostcode: {
    postcode: string;
    lat: number;
    lng: number;
    laName: string | null;
  } | null;
}

export const TOP10_CATEGORIES: Top10CategoryMeta[] = [
  {
    id: "gcse",
    label: "Top 10 GCSE (Attainment 8)",
    shortLabel: "GCSE Attainment 8",
    group: "Academics",
    description:
      "Highest 2025/26 Attainment 8 scores (minimum 20 pupils; excludes IGCSE-distorted independent records).",
    accentColor: "#153b5e",
    softBg: "#eaf1f8",
    unit: "pts",
    higherIsBetter: true,
    benchmarkValue: 46.2,
    benchmarkLabel: "England State Avg: 46.2",
    maxScale: 90,
  },
  {
    id: "contextual",
    label: "Top 10 Beating Similar Peers",
    shortLabel: "Contextual Value",
    group: "Academics",
    description:
      "State schools outperforming their 20 statistically similar intake peers (matched on FSM6, IDACI, SEN & EAL) by the widest Attainment 8 margin.",
    accentColor: "#0d9488",
    softBg: "#e6f6f4",
    unit: "A8 pts",
    higherIsBetter: true,
    benchmarkValue: 0,
    benchmarkLabel: "Peer Median: 0.0",
  },
  {
    id: "alevel",
    label: "Top 10 A-Level & Sixth Form",
    shortLabel: "A-Level Results",
    group: "Academics",
    description:
      "Highest 16–18 A-Level Average Point Score (APS per entry) across state and independent sixth forms (minimum 20 students).",
    accentColor: "#4f46e5",
    softBg: "#eef0ff",
    unit: "APS",
    higherIsBetter: true,
    benchmarkValue: 35.3,
    benchmarkLabel: "England Avg: 35.3 (C+)",
    maxScale: 60,
  },
  {
    id: "ofsted",
    label: "Top 10 Ofsted Report Cards",
    shortLabel: "Ofsted Leaders",
    group: "Climate & Inspection",
    description:
      "Highest-rated schools under Ofsted's renewed multi-area Report Card framework (Nov 2025+), ranked by Exceptional & Strong Standard ratings.",
    accentColor: "#059669",
    softBg: "#e6f6ef",
    unit: "/ 5.0",
    higherIsBetter: true,
    benchmarkValue: 3.0,
    benchmarkLabel: "Expected Standard: 3.0",
    maxScale: 5.0,
  },
  {
    id: "attendance",
    label: "Top 10 Highest Attendance",
    shortLabel: "Attendance",
    group: "Climate & Inspection",
    description:
      "Highest overall pupil attendance rates across England state secondary schools, with lowest persistent absence as tie-breaker.",
    accentColor: "#157355",
    softBg: "#e6f4ee",
    unit: "%",
    higherIsBetter: true,
    benchmarkValue: 91.2,
    benchmarkLabel: "England Avg: 91.2%",
    maxScale: 100,
  },
  {
    id: "exclusions",
    label: "Top 10 Lowest Suspensions & Exclusions",
    shortLabel: "Lowest Exclusions",
    group: "Climate & Inspection",
    description:
      "Calmest behaviour climates: lowest suspension and permanent exclusion rates among mainstream secondary schools (roll ≥ 200).",
    accentColor: "#0284c7",
    softBg: "#e6f4fc",
    unit: "%",
    higherIsBetter: false,
    benchmarkValue: 18.9,
    benchmarkLabel: "England Avg: 18.9%",
    maxScale: 25,
  },
  {
    id: "admissions",
    label: "Top 10 Most Oversubscribed (Admissions)",
    shortLabel: "Admissions Demand",
    group: "Admissions & Inclusion",
    description:
      "Most in-demand secondary schools ranked by 1st-preference applications per place offered (2026 entry, ≥ 50 first preferences).",
    accentColor: "#d97706",
    softBg: "#fef5e7",
    unit: "× ratio",
    higherIsBetter: true,
    benchmarkValue: 1.0,
    benchmarkLabel: "1.0× Balanced Demand",
  },
  {
    id: "inclusion",
    label: "Top 10 Disadvantaged & Inclusion Champions",
    shortLabel: "Inclusion & Equity",
    group: "Admissions & Inclusion",
    description:
      "Schools delivering the strongest Attainment 8 outcomes for disadvantaged (FSM6) pupils and narrowing the attainment gap.",
    accentColor: "#7c3aed",
    softBg: "#f3eefe",
    unit: "Disadv A8",
    higherIsBetter: true,
    benchmarkValue: 34.5,
    benchmarkLabel: "England Disadv Avg: 34.5",
    maxScale: 80,
  },
  {
    id: "parent_view",
    label: "Top 10 Parent Recommendation (Parent View)",
    shortLabel: "Parent View",
    group: "Climate & Inspection",
    description:
      "Highest percentage of parents who would recommend the school to another parent (Ofsted Parent View, minimum 25 responses).",
    accentColor: "#ea580c",
    softBg: "#fff1e8",
    unit: "%",
    higherIsBetter: true,
    benchmarkValue: 82,
    benchmarkLabel: "Typical Avg: 82%",
    maxScale: 100,
  },
  {
    id: "teacher_pay",
    label: "Top 10 Highest Mean Teacher Salary",
    shortLabel: "Teacher Pay",
    group: "Workforce",
    description:
      "Highest mean gross FTE teacher salary from the official DfE School Workforce Census.",
    accentColor: "#be123c",
    softBg: "#fdebf0",
    unit: "£",
    higherIsBetter: true,
    benchmarkValue: 46500,
    benchmarkLabel: "England Avg: £46.5k",
  },
  {
    id: "class_size",
    label: "Top 10 Lowest Pupil-to-Teacher Ratio",
    shortLabel: "Smallest Classes (PTR)",
    group: "Workforce",
    description:
      "Most favourable staffing ratios (fewest pupils per teacher) among mainstream state secondary schools (roll ≥ 200).",
    accentColor: "#2563eb",
    softBg: "#eaf1ff",
    unit: ": 1",
    higherIsBetter: false,
    benchmarkValue: 16.5,
    benchmarkLabel: "England Avg: 16.5 : 1",
    maxScale: 22,
  },
  {
    id: "destinations",
    label: "Top 10 University & Higher Education Progression",
    shortLabel: "University (HE) Dest.",
    group: "Academics",
    description:
      "Highest proportion of 16–18 leavers progressing to sustained Higher Education destinations.",
    accentColor: "#0f766e",
    softBg: "#e6f5f3",
    unit: "% HE",
    higherIsBetter: true,
    benchmarkValue: 65,
    benchmarkLabel: "Typical 6th Form Avg: 65%",
    maxScale: 100,
  },
];

export const TOP10_CATEGORY_MAP: Record<Top10CategoryId, Top10CategoryMeta> =
  Object.fromEntries(TOP10_CATEGORIES.map((c) => [c.id, c])) as Record<
    Top10CategoryId,
    Top10CategoryMeta
  >;
