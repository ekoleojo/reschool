import { getDb, getDbVersion } from "./db";
import {
  BASE_SELECT,
  haversineMiles,
  lookupPostcode,
  mapRowToSummary,
  type RawJoinedRow,
} from "./queries";
import {
  TOP10_CATEGORY_MAP,
  type Top10CategoryId,
  type Top10Entry,
  type Top10Response,
} from "./top10-meta";
import type { SchoolSummary } from "./types";

let top10CacheVer = "";
const top10DefaultCache = new Map<Top10CategoryId, Top10Response>();

export interface Top10Params {
  category?: Top10CategoryId;
  sector?: "all" | "state" | "independent";
  gender?: "all" | "Girls" | "Boys" | "Mixed";
  admissions?: "all" | "grammar" | "non-selective" | "selective";
  region?: string;
  postcode?: string;
  radiusMiles?: number;
  sendFocus?: boolean;
  sixthFormOnly?: boolean;
  reportCardOnly?: boolean;
}

function scoreOfstedReportCard(school: SchoolSummary): {
  score: number;
  exceptionalCount: number;
  strongCount: number;
  summary: string;
} | null {
  const o = school.ofsted;
  if (!o) return null;
  if (o.frameworkVersion === "report_card_2025" && o.reportCardAreas && o.reportCardAreas.length > 0) {
    let sum = 0;
    let exc = 0;
    let strong = 0;
    for (const area of o.reportCardAreas) {
      const lv = area.level.toLowerCase();
      let pts = 3;
      if (lv.includes("exceptional") || lv.includes("exemplary")) {
        pts = 5;
        exc += 1;
      } else if (lv.includes("strong")) {
        pts = 4;
        strong += 1;
      } else if (lv.includes("expected")) {
        pts = 3;
      } else if (lv.includes("attention")) {
        pts = 2;
      } else if (lv.includes("urgent") || lv.includes("concern")) {
        pts = 1;
      }
      sum += pts;
    }
    const avg = Math.round((sum / o.reportCardAreas.length) * 100) / 100;
    const parts: string[] = [];
    if (exc > 0) parts.push(`${exc} Exceptional`);
    if (strong > 0) parts.push(`${strong} Strong`);
    return {
      score: avg,
      exceptionalCount: exc,
      strongCount: strong,
      summary: parts.length > 0 ? parts.join(" · ") : "Expected Standard",
    };
  }
  if (o.frameworkVersion === "legacy_eif" && o.legacyOverallGrade === "Outstanding") {
    return {
      score: 4.0,
      exceptionalCount: 0,
      strongCount: 0,
      summary: `Legacy Outstanding (${o.inspectionDate.slice(-4)})`,
    };
  }
  return null;
}

export function queryTop10(params: Top10Params = {}): Top10Response {
  const category: Top10CategoryId =
    params.category && params.category in TOP10_CATEGORY_MAP
      ? params.category
      : "gcse";

  const isUnfiltered =
    (!params.sector || params.sector === "all") &&
    (!params.gender || params.gender === "all") &&
    (!params.admissions || params.admissions === "all") &&
    (!params.region || params.region === "all") &&
    !(params.postcode || "").trim() &&
    !params.sendFocus &&
    !params.sixthFormOnly &&
    !params.reportCardOnly;

  const ver = getDbVersion();
  if (ver !== top10CacheVer) {
    top10CacheVer = ver;
    top10DefaultCache.clear();
  }
  if (isUnfiltered && top10DefaultCache.has(category)) {
    return top10DefaultCache.get(category)!;
  }

  const db = getDb();
  const whereClauses: string[] = ["s.status = 'Open'"];
  const bindValues: unknown[] = [];

  if (params.sector && params.sector !== "all") {
    whereClauses.push("s.sector = ?");
    bindValues.push(params.sector);
  }
  if (params.gender && params.gender !== "all") {
    whereClauses.push("s.gender = ?");
    bindValues.push(params.gender);
  }
  if (params.admissions === "grammar") {
    whereClauses.push("s.sector = 'state' AND s.admissions_policy = 'Selective'");
  } else if (params.admissions === "non-selective") {
    whereClauses.push("s.admissions_policy = 'Non-selective'");
  } else if (params.admissions === "selective") {
    whereClauses.push("s.admissions_policy LIKE 'Selective%'");
  }
  if (params.region && params.region !== "all") {
    whereClauses.push("s.region = ?");
    bindValues.push(params.region);
  }
  if (params.sixthFormOnly) {
    whereClauses.push("s.has_sixth_form = 1");
  }
  if (params.reportCardOnly) {
    whereClauses.push("o.framework_version = 'report_card_2025'");
  }
  if (params.sendFocus) {
    whereClauses.push(
      "(COALESCE(dem.sen_support_pct, 0) + COALESCE(dem.ehcp_pct, 0) >= 15.0 OR COALESCE(pv.send_support_pct, 0) >= 75.0)"
    );
  }

  // Category-specific eligibility & ordering
  let orderSql = "COALESCE(k4.attainment_8, 0) DESC";
  switch (category) {
    case "gcse":
      whereClauses.push(
        "k4.attainment_8 IS NOT NULL AND COALESCE(k4.igcse_caveat, 0) = 0 AND COALESCE(k4.cohort_size, 0) >= 20"
      );
      orderSql = "k4.attainment_8 DESC, COALESCE(k4.eng_maths_5_plus, 0) DESC";
      break;
    case "contextual":
      whereClauses.push(
        "sc.contextual_delta_a8 IS NOT NULL AND COALESCE(k4.cohort_size, 0) >= 20"
      );
      orderSql = "sc.contextual_delta_a8 DESC, COALESCE(k4.attainment_8, 0) DESC";
      break;
    case "alevel":
      whereClauses.push(
        "k5.alevel_aps IS NOT NULL AND COALESCE(k5.cohort_size, 0) >= 20"
      );
      orderSql = "k5.alevel_aps DESC, COALESCE(k5.aab_facilitating_pct, 0) DESC";
      break;
    case "ofsted":
      whereClauses.push(
        "(o.framework_version = 'report_card_2025' OR (o.framework_version = 'legacy_eif' AND o.legacy_overall_grade = 'Outstanding'))"
      );
      orderSql =
        "CASE WHEN o.framework_version = 'report_card_2025' THEN 1 ELSE 0 END DESC, COALESCE(sc.p1_academic, 0) DESC";
      break;
    case "attendance":
      whereClauses.push(
        "att.overall_attendance_pct IS NOT NULL AND att.overall_attendance_pct <= 100.0 AND COALESCE(s.roll, 0) >= 150"
      );
      orderSql =
        "att.overall_attendance_pct DESC, COALESCE(att.persistent_absence_pct, 99) ASC";
      break;
    case "exclusions":
      whereClauses.push(
        "att.suspension_rate IS NOT NULL AND COALESCE(s.roll, 0) >= 200"
      );
      orderSql =
        "att.suspension_rate ASC, COALESCE(att.permanent_exclusion_rate, 0) ASC, COALESCE(att.overall_attendance_pct, 0) DESC";
      break;
    case "admissions":
      whereClauses.push(
        "adm.oversubscription_ratio IS NOT NULL AND COALESCE(adm.first_pref_apps, 0) >= 50"
      );
      orderSql =
        "adm.oversubscription_ratio DESC, COALESCE(adm.first_pref_apps, 0) DESC";
      break;
    case "inclusion":
      whereClauses.push(
        "k4.disadv_a8 IS NOT NULL AND COALESCE(k4.igcse_caveat, 0) = 0 AND COALESCE(k4.cohort_size, 0) >= 20"
      );
      orderSql = "k4.disadv_a8 DESC, COALESCE(sc.p4_inclusion, 0) DESC";
      break;
    case "parent_view":
      whereClauses.push(
        "pv.recommend_pct IS NOT NULL AND COALESCE(pv.responses, 0) >= 25"
      );
      orderSql =
        "pv.recommend_pct DESC, COALESCE(pv.happy_safe_pct, 0) DESC, pv.responses DESC";
      break;
    case "teacher_pay":
      whereClauses.push("wf.mean_teacher_salary IS NOT NULL AND wf.mean_teacher_salary >= 25000");
      orderSql =
        "wf.mean_teacher_salary DESC, COALESCE(wf.pupil_teacher_ratio, 99) ASC";
      break;
    case "class_size":
      whereClauses.push(
        "wf.pupil_teacher_ratio IS NOT NULL AND wf.pupil_teacher_ratio >= 6.0 AND COALESCE(s.roll, 0) >= 200"
      );
      orderSql =
        "wf.pupil_teacher_ratio ASC, COALESCE(wf.qts_pct, 0) DESC, COALESCE(k4.attainment_8, 0) DESC";
      break;
    case "destinations":
      whereClauses.push("d5.he_pct IS NOT NULL");
      orderSql =
        "d5.he_pct DESC, COALESCE(k5.alevel_aps, 0) DESC, COALESCE(d4.sustained_overall_pct, 0) DESC";
      break;
  }

  // Optional postcode radius bounding box via R-Tree
  const pcRaw = (params.postcode || "").trim();
  const resolvedPostcode = pcRaw ? lookupPostcode(pcRaw) : null;
  const radius = params.radiusMiles && params.radiusMiles > 0 ? params.radiusMiles : 15;

  if (resolvedPostcode) {
    const latDelta = radius / 69.0;
    const lngDelta = radius / (69.0 * Math.cos((resolvedPostcode.lat * Math.PI) / 180));
    whereClauses.push(
      "CAST(s.urn AS INTEGER) IN (SELECT urn_int FROM schools_rtree WHERE min_lat >= ? AND max_lat <= ? AND min_lng >= ? AND max_lng <= ?)"
    );
    bindValues.push(
      resolvedPostcode.lat - latDelta,
      resolvedPostcode.lat + latDelta,
      resolvedPostcode.lng - lngDelta,
      resolvedPostcode.lng + lngDelta
    );
  }

  const sql = `${BASE_SELECT} WHERE ${whereClauses.join(" AND ")} ORDER BY ${orderSql}, s.name ASC`;
  const rows = db.prepare(sql).all(...bindValues) as RawJoinedRow[];

  const mapped: SchoolSummary[] = [];
  for (const r of rows) {
    let dist: number | null = null;
    if (resolvedPostcode && r.lat !== null && r.lng !== null) {
      dist = haversineMiles(resolvedPostcode.lat, resolvedPostcode.lng, r.lat, r.lng);
      if (dist > radius) continue;
    }
    mapped.push(mapRowToSummary(r, dist));
  }

  // Special multi-area Report Card sorting for Ofsted category
  if (category === "ofsted") {
    const scored = mapped
      .map((s) => ({ school: s, ofstedScore: scoreOfstedReportCard(s) }))
      .filter((x): x is { school: SchoolSummary; ofstedScore: NonNullable<ReturnType<typeof scoreOfstedReportCard>> } =>
        x.ofstedScore !== null
      );
    scored.sort(
      (a, b) =>
        (b.school.ofsted?.frameworkVersion === "report_card_2025" ? 1 : 0) -
          (a.school.ofsted?.frameworkVersion === "report_card_2025" ? 1 : 0) ||
        b.ofstedScore.score - a.ofstedScore.score ||
        b.ofstedScore.exceptionalCount - a.ofstedScore.exceptionalCount ||
        (b.school.scores.p1 ?? 0) - (a.school.scores.p1 ?? 0)
    );

    const top = scored.slice(0, 10).map((item, idx): Top10Entry => ({
      rank: idx + 1,
      metricValue: item.ofstedScore.score,
      metricFormatted: `${item.ofstedScore.score.toFixed(2)} / 5`,
      secondaryMetric: item.ofstedScore.summary,
      school: item.school,
    }));

    const ofstedResp: Top10Response = {
      category,
      entries: top,
      totalEligible: scored.length,
      resolvedPostcode,
    };
    if (isUnfiltered) {
      top10DefaultCache.set(category, ofstedResp);
    }
    return ofstedResp;
  }

  const top10 = mapped.slice(0, 10).map((school, idx): Top10Entry => {
    let val = 0;
    let formatted = "N/A";
    let secondary = "";

    switch (category) {
      case "gcse":
        val = school.ks4?.attainment8 ?? 0;
        formatted = val.toFixed(1);
        secondary =
          school.ks4?.engMaths5Plus != null
            ? `${school.ks4.engMaths5Plus.toFixed(1)}% Eng & Maths 5+`
            : `${school.ks4?.cohortSize ?? "—"} pupils`;
        break;
      case "contextual":
        val = school.scores.contextualDeltaA8 ?? 0;
        formatted = `${val >= 0 ? "+" : ""}${val.toFixed(1)}`;
        secondary = `A8 ${school.ks4?.attainment8?.toFixed(1) ?? "—"} vs ${school.scores.similarPeerMedianA8?.toFixed(1) ?? "—"} peer median`;
        break;
      case "alevel":
        val = school.ks5?.alevelAps ?? 0;
        formatted = `${school.ks5?.alevelAvgGrade ?? ""} (${val.toFixed(1)})`.trim();
        secondary =
          school.ks5?.aabFacilitatingPct != null
            ? `${school.ks5.aabFacilitatingPct.toFixed(1)}% AAB+ · ${school.ks5.cohortSize ?? "—"} students`
            : `${school.ks5?.cohortSize ?? "—"} A-Level students`;
        break;
      case "attendance":
        val = school.attendance?.overallAttendancePct ?? 0;
        formatted = `${val.toFixed(1)}%`;
        secondary =
          school.attendance?.persistentAbsencePct != null
            ? `Persistent absence: ${school.attendance.persistentAbsencePct.toFixed(1)}%`
            : school.attendance?.academicYear ?? "";
        break;
      case "exclusions":
        val = school.attendance?.suspensionRate ?? 0;
        formatted = `${val.toFixed(2)}%`;
        secondary = `Perm excl: ${(school.attendance?.permanentExclusionRate ?? 0).toFixed(2)}% · Attend: ${school.attendance?.overallAttendancePct?.toFixed(1) ?? "—"}%`;
        break;
      case "admissions":
        val = school.admissions?.oversubscriptionRatio ?? 0;
        formatted = `${val.toFixed(2)}×`;
        secondary = `${school.admissions?.firstPrefApps ?? "—"} 1st-pref apps for ${school.admissions?.offersMade ?? "—"} offers`;
        break;
      case "inclusion":
        val = school.ks4?.disadvA8 ?? 0;
        formatted = val.toFixed(1);
        secondary = `Non-disadv A8: ${school.ks4?.nonDisadvA8?.toFixed(1) ?? "—"} · FSM: ${school.demographics?.fsm6Pct?.toFixed(1) ?? "—"}%`;
        break;
      case "parent_view":
        val = school.parentView?.recommendPct ?? 0;
        formatted = `${val.toFixed(0)}%`;
        secondary = `${school.parentView?.responses ?? 0} responses · ${school.parentView?.happySafePct?.toFixed(0) ?? "—"}% happy & safe`;
        break;
      case "teacher_pay":
        val = school.workforce?.meanTeacherSalary ?? 0;
        formatted = `£${(val / 1000).toFixed(1)}k`;
        secondary = `${school.workforce?.regionalPayBand ?? "England"} · PTR ${school.workforce?.pupilTeacherRatio?.toFixed(1) ?? "—"} : 1`;
        break;
      case "class_size":
        val = school.workforce?.pupilTeacherRatio ?? 0;
        formatted = `${val.toFixed(1)} : 1`;
        secondary = `QTS: ${school.workforce?.qtsPct?.toFixed(1) ?? "—"}% · Roll: ${school.roll?.toLocaleString() ?? "—"}`;
        break;
      case "destinations":
        val = school.destinations?.hePct ?? 0;
        formatted = `${val.toFixed(1)}%`;
        secondary = `A-Level avg: ${school.ks5?.alevelAvgGrade ?? "—"} (${school.ks5?.alevelAps?.toFixed(1) ?? "—"})`;
        break;
    }

    return {
      rank: idx + 1,
      metricValue: val,
      metricFormatted: formatted,
      secondaryMetric: secondary,
      school,
    };
  });

  const response: Top10Response = {
    category,
    entries: top10,
    totalEligible: mapped.length,
    resolvedPostcode,
  };
  if (isUnfiltered) {
    top10DefaultCache.set(category, response);
  }
  return response;
}
