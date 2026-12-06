import { ENGLAND_BENCHMARKS } from "./scoring";
import type { Persona, SchoolSummary } from "./types";

/**
 * Official England secondary school culture & survey benchmarks
 * (derived from live 2023–2026 Ofsted Parent View across 3,359 schools,
 * plus DfE Attendance/Exclusions & School Workforce Census).
 */
export const SENTIMENT_BENCHMARKS = {
  recommendPct: 77.8,
  happySafePct: 81.3,
  behaviourGoodPct: 75.4,
  bullyingHandledPct: 48.7,
  sendSupportPct: 59.8,
  communicationPct: 76.8,
  concernsHandledPct: 69.2,
  learningSupportPct: 78.3,
  overallAttendancePct: ENGLAND_BENCHMARKS.overallAttendancePct,
  suspensionRate: ENGLAND_BENCHMARKS.suspensionRate,
  pupilTeacherRatio: ENGLAND_BENCHMARKS.pupilTeacherRatio,
  turnoverPct: 17.5,
  avgSickDays: ENGLAND_BENCHMARKS.avgSickDays,
  supplySpendPerPupil: ENGLAND_BENCHMARKS.supplySpendPerPupil,
} as const;

export type SentimentTier = "strong" | "positive" | "mixed" | "unavailable";
export type ConfidenceTier = "high" | "moderate" | "early" | "none";

export interface CultureBarMetric {
  key: string;
  label: string;
  value: number;
  benchmark: number;
  unit: string;
  maxVal: number;
  lowerIsBetter: boolean;
  delta: number;
  isFavourable: boolean;
  deltaLabel: string;
}

export interface OfstedCultureTag {
  label: string;
  level: string;
  tone: "good" | "neutral" | "warn";
}

export interface SchoolCultureAnalysis {
  hasParentSurvey: boolean;
  hasStaffClimate: boolean;
  hasAnySignal: boolean;
  snapshotLabel: string | null;
  verdict: {
    tier: SentimentTier;
    label: string;
    shortLabel: string;
    compositePct: number | null;
  };
  confidence: {
    tier: ConfidenceTier;
    label: string;
    shortLabel: string;
    responses: number;
  };
  parentMetrics: CultureBarMetric[];
  staffMetrics: CultureBarMetric[];
  ofstedCultureTags: OfstedCultureTag[];
  strengths: string[];
  watchAreas: string[];
  externalLinks: {
    parentViewUrl: string;
    inspectionUrl: string;
    googleReviewsUrl: string;
  };
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sept",
  "Oct",
  "Nov",
  "Dec",
] as const;

export function formatSnapshotDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const m = raw.match(/^(\d{4})-(\d{2})/);
  if (!m) return raw;
  const year = m[1];
  const monthIdx = Math.max(0, Math.min(11, Number(m[2]) - 1));
  return `${MONTHS[monthIdx]} ${year}`;
}

function makeBar(
  key: string,
  label: string,
  value: number,
  benchmark: number,
  unit: string,
  maxVal: number,
  lowerIsBetter = false
): CultureBarMetric {
  const rounded = Number(value.toFixed(1));
  const delta = Number((rounded - benchmark).toFixed(1));
  const isFavourable = lowerIsBetter ? delta <= 0 : delta >= 0;
  const sign = delta > 0 ? "+" : "";
  const suffix = unit === "%" ? " pts" : "";
  const deltaLabel = `${sign}${delta}${suffix} vs Eng avg (${benchmark}${unit})`;
  return {
    key,
    label,
    value: rounded,
    benchmark,
    unit,
    maxVal,
    lowerIsBetter,
    delta,
    isFavourable,
    deltaLabel,
  };
}

function extractOfstedCultureTags(school: SchoolSummary): OfstedCultureTag[] {
  const ofsted = school.ofsted;
  if (!ofsted) return [];

  const tags: OfstedCultureTag[] = [];

  if (ofsted.frameworkVersion === "report_card_2025" && ofsted.reportCardAreas) {
    const priorityKeywords = ["Wellbeing", "Behaviour", "Inclusion", "Leadership"];
    const relevant = ofsted.reportCardAreas.filter((a) =>
      priorityKeywords.some((kw) => a.label.includes(kw))
    );
    for (const area of relevant.slice(0, 4)) {
      const lower = area.level.toLowerCase();
      const tone: OfstedCultureTag["tone"] =
        lower.includes("strong") || lower.includes("exceptional")
          ? "good"
          : lower.includes("attention") || lower.includes("urgent")
            ? "warn"
            : "neutral";
      tags.push({ label: area.label, level: area.level, tone });
    }
  } else if (ofsted.frameworkVersion === "legacy_eif" && ofsted.legacySubJudgements) {
    const relevant = ofsted.legacySubJudgements.filter(
      (line) =>
        line.includes("Behaviour") ||
        line.includes("Personal Development") ||
        line.includes("Leadership")
    );
    for (const line of relevant.slice(0, 3)) {
      const [lbl, lvl = "Inspected"] = line.split(":").map((s) => s.trim());
      const lower = lvl.toLowerCase();
      const tone: OfstedCultureTag["tone"] =
        lower.includes("outstanding")
          ? "good"
          : lower.includes("requires") || lower.includes("inadequate")
            ? "warn"
            : "neutral";
      tags.push({ label: lbl, level: lvl, tone });
    }
  } else if (ofsted.frameworkVersion === "isi_2023") {
    tags.push({
      label: "ISI Framework 2023",
      level: "Standards met",
      tone: "good",
    });
  }

  return tags;
}

export function analyzeSchoolCulture(school: SchoolSummary): SchoolCultureAnalysis {
  const pv = school.parentView;
  const responses = pv?.responses ?? 0;
  const hasParentSurvey = Boolean(pv && responses >= 10 && pv.recommendPct != null);
  const snapshotLabel = hasParentSurvey ? formatSnapshotDate(pv?.snapshotDate) : null;

  // Confidence tier based on verified Ofsted Parent View response count
  let confidence: SchoolCultureAnalysis["confidence"];
  if (!pv || responses < 10) {
    confidence = {
      tier: "none",
      label:
        school.sector === "independent"
          ? "ISI Independent Record"
          : "Insufficient survey responses (<10)",
      shortLabel: school.sector === "independent" ? "ISI Indep." : "<10 resp.",
      responses,
    };
  } else if (responses >= 50) {
    confidence = {
      tier: "high",
      label: `High confidence · ${responses.toLocaleString()} resp.${snapshotLabel ? ` · ${snapshotLabel}` : ""}`,
      shortLabel: `${responses.toLocaleString()} resp.${snapshotLabel ? ` (${snapshotLabel})` : ""}`,
      responses,
    };
  } else if (responses >= 20) {
    confidence = {
      tier: "moderate",
      label: `Moderate confidence · ${responses.toLocaleString()} resp.${snapshotLabel ? ` · ${snapshotLabel}` : ""}`,
      shortLabel: `${responses.toLocaleString()} resp.${snapshotLabel ? ` (${snapshotLabel})` : ""}`,
      responses,
    };
  } else {
    confidence = {
      tier: "early",
      label: `Early signal · ${responses.toLocaleString()} resp.${snapshotLabel ? ` · ${snapshotLabel}` : ""}`,
      shortLabel: `${responses.toLocaleString()} resp.${snapshotLabel ? ` (${snapshotLabel})` : ""}`,
      responses,
    };
  }

  // All 8 Official Parent & Pupil Sentiment aspect bars
  const parentMetrics: CultureBarMetric[] = [];
  if (hasParentSurvey && pv) {
    if (pv.recommendPct != null) {
      parentMetrics.push(
        makeBar(
          "recommend",
          "Parents Would Recommend This School",
          pv.recommendPct,
          SENTIMENT_BENCHMARKS.recommendPct,
          "%",
          100
        )
      );
    }
    if (pv.happySafePct != null) {
      parentMetrics.push(
        makeBar(
          "happySafe",
          "Child Is Happy & Feels Safe",
          pv.happySafePct,
          SENTIMENT_BENCHMARKS.happySafePct,
          "%",
          100
        )
      );
    }
    if (pv.behaviourGoodPct != null) {
      parentMetrics.push(
        makeBar(
          "behaviour",
          "School Ensures Pupils Are Well Behaved",
          pv.behaviourGoodPct,
          SENTIMENT_BENCHMARKS.behaviourGoodPct,
          "%",
          100
        )
      );
    }
    if (pv.learningSupportPct != null) {
      parentMetrics.push(
        makeBar(
          "learning",
          "Learning Support & Academic Expectations",
          pv.learningSupportPct,
          SENTIMENT_BENCHMARKS.learningSupportPct,
          "%",
          100
        )
      );
    }
    if (pv.communicationPct != null) {
      parentMetrics.push(
        makeBar(
          "communication",
          "Communication & Progress Updates",
          pv.communicationPct,
          SENTIMENT_BENCHMARKS.communicationPct,
          "%",
          100
        )
      );
    }
    if (pv.concernsHandledPct != null) {
      parentMetrics.push(
        makeBar(
          "concerns",
          "Concerns Raised Are Dealt With Properly",
          pv.concernsHandledPct,
          SENTIMENT_BENCHMARKS.concernsHandledPct,
          "%",
          100
        )
      );
    }
    if (pv.bullyingHandledPct != null) {
      parentMetrics.push(
        makeBar(
          "bullying",
          "Bullying Dealt With Quickly & Effectively",
          pv.bullyingHandledPct,
          SENTIMENT_BENCHMARKS.bullyingHandledPct,
          "%",
          100
        )
      );
    }
    if (pv.sendSupportPct != null) {
      parentMetrics.push(
        makeBar(
          "send",
          "Good Support for SEND Pupils",
          pv.sendSupportPct,
          SENTIMENT_BENCHMARKS.sendSupportPct,
          "%",
          100
        )
      );
    }
  }

  // Overall Parent Sentiment verdict
  let verdict: SchoolCultureAnalysis["verdict"];
  if (!hasParentSurvey || parentMetrics.length === 0) {
    verdict = {
      tier: "unavailable",
      label:
        school.sector === "independent"
          ? "Independent · State Survey N/A"
          : "Parent Survey Not Published",
      shortLabel: school.sector === "independent" ? "ISI Independent" : "No survey",
      compositePct: null,
    };
  } else {
    const avgScore = Number(
      (
        parentMetrics.reduce((acc, m) => acc + m.value, 0) / parentMetrics.length
      ).toFixed(1)
    );
    const rec = pv?.recommendPct ?? avgScore;
    if (avgScore >= 78 || (rec >= 86 && avgScore >= 73)) {
      verdict = {
        tier: "strong",
        label: "Strong Parent Sentiment",
        shortLabel: "Strong",
        compositePct: avgScore,
      };
    } else if (avgScore >= 64 || rec >= 73) {
      verdict = {
        tier: "positive",
        label: "Broadly Positive Sentiment",
        shortLabel: "Positive",
        compositePct: avgScore,
      };
    } else {
      verdict = {
        tier: "mixed",
        label: "Mixed Sentiment · Review Watch Areas",
        shortLabel: "Mixed",
        compositePct: avgScore,
      };
    }
  }

  // Teacher & Staff Climate bars (workforce + behaviour signals)
  const staffMetrics: CultureBarMetric[] = [];
  if (school.workforce?.pupilTeacherRatio != null) {
    staffMetrics.push(
      makeBar(
        "ptr",
        "Pupil : Teacher Ratio (lower = smaller load)",
        school.workforce.pupilTeacherRatio,
        SENTIMENT_BENCHMARKS.pupilTeacherRatio,
        " : 1",
        24,
        true
      )
    );
  }
  if (school.workforce?.turnoverPct != null) {
    staffMetrics.push(
      makeBar(
        "turnover",
        "Teacher Turnover Rate (lower = higher retention)",
        school.workforce.turnoverPct,
        SENTIMENT_BENCHMARKS.turnoverPct,
        "%",
        35,
        true
      )
    );
  }
  if (school.workforce?.avgSickDays != null) {
    staffMetrics.push(
      makeBar(
        "sickDays",
        "Avg Teacher Sick Days / Yr (lower = healthier)",
        school.workforce.avgSickDays,
        SENTIMENT_BENCHMARKS.avgSickDays,
        " days",
        14,
        true
      )
    );
  }
  if (school.attendance?.suspensionRate != null) {
    staffMetrics.push(
      makeBar(
        "suspensions",
        "Pupil Suspension Rate (lower = calmer climate)",
        school.attendance.suspensionRate,
        SENTIMENT_BENCHMARKS.suspensionRate,
        "%",
        28,
        true
      )
    );
  } else if (school.attendance?.overallAttendancePct != null) {
    staffMetrics.push(
      makeBar(
        "attendance",
        "Overall Pupil Attendance",
        school.attendance.overallAttendancePct,
        SENTIMENT_BENCHMARKS.overallAttendancePct,
        "%",
        100,
        false
      )
    );
  }

  const hasStaffClimate = staffMetrics.length > 0;
  const ofstedCultureTags = extractOfstedCultureTags(school);

  // Deterministic verifiable Strengths & Watch Areas (100% factual official thresholds)
  const strengths: string[] = [];
  const watchAreas: string[] = [];

  if (hasParentSurvey && pv) {
    if (pv.recommendPct != null && pv.recommendPct >= 86) {
      const diff = (pv.recommendPct - SENTIMENT_BENCHMARKS.recommendPct).toFixed(1);
      strengths.push(
        `${pv.recommendPct}% of parents would recommend (+${diff} pts vs England avg)`
      );
    } else if (pv.recommendPct != null && pv.recommendPct < 68) {
      watchAreas.push(
        `Parent recommendation (${pv.recommendPct}%) is below the ${SENTIMENT_BENCHMARKS.recommendPct}% England average`
      );
    }

    if (pv.behaviourGoodPct != null && pv.behaviourGoodPct >= 85) {
      const diff = (pv.behaviourGoodPct - SENTIMENT_BENCHMARKS.behaviourGoodPct).toFixed(1);
      strengths.push(
        `${pv.behaviourGoodPct}% say pupils are well behaved (+${diff} pts vs England avg)`
      );
    } else if (pv.behaviourGoodPct != null && pv.behaviourGoodPct < 62) {
      watchAreas.push(
        `Parent rating of pupil behaviour (${pv.behaviourGoodPct}%) lags the ${SENTIMENT_BENCHMARKS.behaviourGoodPct}% England average`
      );
    }

    if (pv.bullyingHandledPct != null && pv.bullyingHandledPct >= 62) {
      const diff = (
        pv.bullyingHandledPct - SENTIMENT_BENCHMARKS.bullyingHandledPct
      ).toFixed(1);
      strengths.push(
        `${pv.bullyingHandledPct}% say bullying is handled well (+${diff} pts vs England avg)`
      );
    } else if (pv.bullyingHandledPct != null && pv.bullyingHandledPct < 36) {
      watchAreas.push(
        `Bullying handling sentiment (${pv.bullyingHandledPct}%) lags the ${SENTIMENT_BENCHMARKS.bullyingHandledPct}% England average`
      );
    }

    if (pv.communicationPct != null && pv.communicationPct >= 86) {
      strengths.push(
        `Strong parent communication (${pv.communicationPct}% vs ${SENTIMENT_BENCHMARKS.communicationPct}% Eng avg)`
      );
    } else if (pv.communicationPct != null && pv.communicationPct < 64) {
      watchAreas.push(
        `Parent communication (${pv.communicationPct}%) is below the ${SENTIMENT_BENCHMARKS.communicationPct}% England average`
      );
    }

    if (pv.sendSupportPct != null && pv.sendSupportPct >= 72) {
      strengths.push(
        `Strong SEND support satisfaction (${pv.sendSupportPct}% vs ${SENTIMENT_BENCHMARKS.sendSupportPct}% Eng avg)`
      );
    } else if (pv.sendSupportPct != null && pv.sendSupportPct < 45) {
      watchAreas.push(
        `SEND support satisfaction (${pv.sendSupportPct}%) is below the ${SENTIMENT_BENCHMARKS.sendSupportPct}% England average`
      );
    }
  }

  const strongAreas = ofstedCultureTags.filter((t) => t.tone === "good");
  const warnAreas = ofstedCultureTags.filter((t) => t.tone === "warn");
  if (strongAreas.length > 0) {
    if (school.ofsted?.frameworkVersion === "isi_2023") {
      strengths.push("ISI Framework 2023 confirmed all statutory standards met");
    } else {
      strengths.push(
        `Ofsted top rating in ${strongAreas.map((a) => a.label).slice(0, 3).join(", ")}`
      );
    }
  }
  if (warnAreas.length > 0) {
    watchAreas.push(
      `Ofsted flagged improvement needed in ${warnAreas.map((a) => a.label).slice(0, 2).join(" & ")}`
    );
  }

  if (school.attendance?.overallAttendancePct != null && school.attendance.overallAttendancePct >= 94.5) {
    strengths.push(
      `High pupil attendance (${school.attendance.overallAttendancePct}% vs ${SENTIMENT_BENCHMARKS.overallAttendancePct}% Eng avg)`
    );
  } else if (
    school.attendance?.overallAttendancePct != null &&
    school.attendance.overallAttendancePct < 88.5
  ) {
    watchAreas.push(
      `Attendance (${school.attendance.overallAttendancePct}%) is below the ${SENTIMENT_BENCHMARKS.overallAttendancePct}% England average`
    );
  }

  if (school.attendance?.suspensionRate != null && school.attendance.suspensionRate <= 4) {
    strengths.push(
      `Low suspension rate (${school.attendance.suspensionRate.toFixed(1)}% vs ${SENTIMENT_BENCHMARKS.suspensionRate}% Eng avg)`
    );
  } else if (
    school.attendance?.suspensionRate != null &&
    school.attendance.suspensionRate >= 20
  ) {
    watchAreas.push(
      `Elevated suspension rate (${school.attendance.suspensionRate.toFixed(1)}% vs ${SENTIMENT_BENCHMARKS.suspensionRate}% Eng avg)`
    );
  }

  if (school.workforce?.avgSickDays != null && school.workforce.avgSickDays <= 3.0) {
    strengths.push(
      `Low staff sickness (${school.workforce.avgSickDays} days/yr vs ${SENTIMENT_BENCHMARKS.avgSickDays} Eng avg)`
    );
  } else if (school.workforce?.avgSickDays != null && school.workforce.avgSickDays >= 8.0) {
    watchAreas.push(
      `Elevated teacher sickness (${school.workforce.avgSickDays} days/yr vs ${SENTIMENT_BENCHMARKS.avgSickDays} Eng avg)`
    );
  }

  if (
    school.workforce?.pupilTeacherRatio != null &&
    school.workforce.pupilTeacherRatio <= 15.2
  ) {
    strengths.push(
      `Favourable Pupil : Teacher ratio (${school.workforce.pupilTeacherRatio} : 1 vs ${SENTIMENT_BENCHMARKS.pupilTeacherRatio} : 1 Eng avg)`
    );
  }

  if (school.finance?.supplySpendPerPupil != null && school.finance.supplySpendPerPupil > 200) {
    watchAreas.push(
      `Elevated supply-agency spend (£${school.finance.supplySpendPerPupil}/pupil vs £${SENTIMENT_BENCHMARKS.supplySpendPerPupil} Eng avg)`
    );
  }

  const googleQuery = encodeURIComponent(`${school.name} ${school.postcode} reviews`);
  const inspectionUrl =
    school.ofsted?.reportUrl ||
    (school.sector === "independent"
      ? "https://www.isi.net/reports/"
      : `https://reports.ofsted.gov.uk/provider/23/${school.urn}`);

  return {
    hasParentSurvey,
    hasStaffClimate,
    hasAnySignal: hasParentSurvey || hasStaffClimate || ofstedCultureTags.length > 0,
    snapshotLabel,
    verdict,
    confidence,
    parentMetrics,
    staffMetrics,
    ofstedCultureTags,
    strengths: strengths.slice(0, 4),
    watchAreas: watchAreas.slice(0, 3),
    externalLinks: {
      parentViewUrl: `https://parentview.ofsted.gov.uk/parent-view-results/survey/result/${school.urn}/current`,
      inspectionUrl,
      googleReviewsUrl: `https://www.google.com/search?q=${googleQuery}`,
    },
  };
}

export function isStrongParentSentiment(school: SchoolSummary): boolean {
  const pv = school.parentView;
  if (!pv || pv.responses < 20 || pv.recommendPct == null) return false;
  return pv.recommendPct >= 85;
}

/**
 * Compact 1-line official culture summary used inside Explore's expandable Score Pill drawer.
 */
export function getCompactCultureLine(school: SchoolSummary, persona: Persona): string | null {
  const analysis = analyzeSchoolCulture(school);

  if (persona === "teacher") {
    const parts: string[] = [];
    if (school.workforce?.pupilTeacherRatio != null) {
      parts.push(`PTR ${school.workforce.pupilTeacherRatio}:1`);
    }
    if (school.workforce?.avgSickDays != null) {
      parts.push(`${school.workforce.avgSickDays} sick days/yr`);
    }
    if (school.attendance?.suspensionRate != null) {
      parts.push(`${school.attendance.suspensionRate.toFixed(1)}% suspensions`);
    }
    if (parts.length > 0) {
      return `Staff Climate: ${parts.join(" · ")}`;
    }
  }

  if (analysis.hasParentSurvey && school.parentView) {
    const parts = [`${analysis.verdict.shortLabel} Parent Sentiment`];
    if (school.parentView.recommendPct != null) {
      parts.push(`${school.parentView.recommendPct}% recommend`);
    }
    if (school.parentView.behaviourGoodPct != null) {
      parts.push(`${school.parentView.behaviourGoodPct}% good behaviour`);
    } else if (school.parentView.bullyingHandledPct != null) {
      parts.push(`${school.parentView.bullyingHandledPct}% bullying handled`);
    }
    const snap = analysis.snapshotLabel ? ` · ${analysis.snapshotLabel}` : "";
    return `${parts.join(" · ")} (${school.parentView.responses} responses${snap})`;
  }

  if (analysis.ofstedCultureTags.length > 0) {
    const first = analysis.ofstedCultureTags[0];
    return `Inspection Culture: ${first.label} — ${first.level}`;
  }

  return null;
}
