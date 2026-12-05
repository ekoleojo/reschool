import type { PresetKey, SchoolSummary, WeightConfig } from "./types";

export const ENGLAND_BENCHMARKS = {
  attainment8: 46.2,
  engMaths5Plus: 46.3,
  ebaccAps: 4.09,
  alevelAps: 35.1,
  alevelAvgGrade: "C+",
  ks4SustainedPct: 94.0,
  hePct: 66.0,
  russellGroupPct: 19.0,
  firstPrefOfferPct: 83.6,
  overallAttendancePct: 91.2,
  persistentAbsencePct: 23.4,
  suspensionRate: 13.8,
  permanentExclusionRate: 0.21,
  fsm6Pct: 29.8,
  senSupportPct: 15.2,
  ehcpPct: 4.5,
  recommendPct: 78,
  pupilTeacherRatio: 16.9,
  meanTeacherSalary: 46800,
  supplySpendPerPupil: 145,
  avgSickDays: 4.8,
} as const;

export const PILLAR_METADATA: Array<{
  key: keyof WeightConfig;
  label: string;
  short: string;
  color: string;
}> = [
  { key: "p1", label: "Academic Attainment (KS4)", short: "Academic", color: "#153B5E" },
  { key: "p2", label: "Sixth Form & Destinations", short: "6th Form & Dest.", color: "#2D6A9F" },
  { key: "p3", label: "Attendance & Behaviour", short: "Attend. & Behav.", color: "#157355" },
  { key: "p4", label: "Inclusion & Equity", short: "Inclusion", color: "#B36B15" },
  { key: "p5", label: "Parent Sentiment (Parent View)", short: "Parent View", color: "#6E5494" },
  { key: "p6", label: "Staffing, Workload & Stability", short: "Staffing & Fin.", color: "#9E3B33" },
];

export const RANKING_PRESETS: Record<
  Exclude<PresetKey, "custom">,
  { label: string; description: string; weights: WeightConfig }
> = {
  parent_balanced: {
    label: "Parent Balanced",
    description: "Balanced Year 7 admission view across KS4 outcomes, attendance, inclusion, destinations, and Parent View.",
    weights: { p1: 30, p2: 15, p3: 25, p4: 15, p5: 15, p6: 0 },
  },
  academic_6th: {
    label: "Academic & 6th Form",
    description: "Prioritises GCSE Attainment 8, English & Maths 5+, A-Level APS, and university destinations.",
    weights: { p1: 45, p2: 35, p3: 10, p4: 0, p5: 10, p6: 0 },
  },
  inclusion_send: {
    label: "Inclusion & SEND",
    description: "Emphasises disadvantaged and SEN pupil attainment, narrow equity gaps, and supportive attendance climate.",
    weights: { p1: 15, p2: 10, p3: 25, p4: 35, p5: 15, p6: 0 },
  },
  teacher_health: {
    label: "Teacher Recruitment Health",
    description: "Built for teachers: weights pupil-to-teacher ratio, salary, supply-spend churn proxy, reserves, and behaviour.",
    weights: { p1: 15, p2: 0, p3: 30, p4: 10, p5: 0, p6: 45 },
  },
  independent_alevel: {
    label: "A-Level & Independent",
    description: "Focuses on published 16–18 A-Level & destination data so independent schools can be ranked alongside state sixth forms.",
    weights: { p1: 20, p2: 80, p3: 0, p4: 0, p5: 0, p6: 0 },
  },
};

export interface PillarBreakdown {
  key: keyof WeightConfig;
  label: string;
  short: string;
  color: string;
  rawWeight: number;
  effectiveWeight: number;
  value: number | null;
  available: boolean;
}

export interface ComputedComposite {
  score: number | null;
  coveragePct: number;
  isRanked: boolean;
  breakdown: PillarBreakdown[];
}

export function computeCompositeScore(
  school: SchoolSummary,
  weights: WeightConfig
): ComputedComposite {
  const totalWeight =
    weights.p1 + weights.p2 + weights.p3 + weights.p4 + weights.p5 + weights.p6;

  if (totalWeight <= 0) {
    return { score: null, coveragePct: 0, isRanked: false, breakdown: [] };
  }

  let activeWeight = 0;
  let weightedSum = 0;

  const rawBreakdown = PILLAR_METADATA.map((meta) => {
    const rawW = weights[meta.key] ?? 0;
    const val = school.scores[meta.key];
    const available = val !== null && val !== undefined;
    if (rawW > 0 && available) {
      activeWeight += rawW;
      weightedSum += rawW * val;
    }
    return {
      key: meta.key,
      label: meta.label,
      short: meta.short,
      color: meta.color,
      rawWeight: rawW,
      effectiveWeight: 0,
      value: val,
      available,
    };
  });

  const coveragePct = Math.round((activeWeight / totalWeight) * 100);
  const isRanked = coveragePct >= 60;
  const score =
    isRanked && activeWeight > 0
      ? Math.round((weightedSum / activeWeight) * 10) / 10
      : null;

  const breakdown = rawBreakdown.map((item) => ({
    ...item,
    effectiveWeight:
      item.available && activeWeight > 0 && item.rawWeight > 0
        ? Math.round((item.rawWeight / activeWeight) * 100)
        : 0,
  }));

  return { score, coveragePct, isRanked, breakdown };
}
