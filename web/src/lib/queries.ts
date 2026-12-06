import { getDb, getDbVersion } from "./db";
import type {
  AdmissionsHistoryPoint,
  DataFreshnessItem,
  EtlRunItem,
  Ks4HistoryPoint,
  OfficialUpdateEvent,
  OfstedArea,
  OfstedSummary,
  SchoolProfile,
  SchoolSummary,
  SimilarPeerCard,
  SitemapSchoolEntry,
  SiteUpdateHubData,
  TrustDetail,
  TrustSummary,
} from "./types";

export interface RawJoinedRow {
  urn: string;
  laestab: string | null;
  name: string;
  slug: string;
  status: string;
  phase: string;
  sector: "state" | "independent";
  school_type: string;
  admissions_policy: string;
  gender: string;
  age_low: number;
  age_high: number;
  has_sixth_form: number;
  trust_uid: string | null;
  trust_name: string | null;
  headteacher: string | null;
  capacity: number | null;
  roll: number | null;
  website_url: string | null;
  town: string | null;
  la_name: string;
  region: string;
  postcode: string;
  lat: number | null;
  lng: number | null;
  inspectorate: "Ofsted" | "ISI";
  predecessor_urn: string | null;
  predecessor_date: string | null;
  lineage_note: string | null;
  // Ofsted
  inspection_number: string | null;
  inspection_date: string | null;
  ofsted_inspectorate: "Ofsted" | "ISI" | null;
  framework_version: "report_card_2025" | "legacy_eif" | "isi_2023" | null;
  legacy_overall_grade: string | null;
  report_card_json: string | null;
  safeguarding_met: number | null;
  report_url: string | null;
  // KS4 latest
  ks4_year: string | null;
  ks4_stage: string | null;
  ks4_cohort: number | null;
  attainment_8: number | null;
  eng_maths_5_plus: number | null;
  eng_maths_4_plus: number | null;
  ebacc_entry_pct: number | null;
  ebacc_aps: number | null;
  disadv_a8: number | null;
  non_disadv_a8: number | null;
  sen_a8: number | null;
  igcse_caveat: number | null;
  // Historical Progress 8 (last published, e.g. 2023/24)
  p8_latest: number | null;
  p8_year: string | null;
  // KS5
  ks5_year: string | null;
  ks5_cohort: number | null;
  alevel_aps: number | null;
  alevel_avg_grade: string | null;
  aab_facilitating_pct: number | null;
  academic_va: number | null;
  // Destinations
  ks4_sustained_pct: number | null;
  he_pct: number | null;
  russell_group_pct: number | null;
  oxbridge_pct: number | null;
  // Admissions latest
  adm_year: number | null;
  pan: number | null;
  first_pref_apps: number | null;
  total_apps: number | null;
  offers_made: number | null;
  first_pref_offer_pct: number | null;
  oversubscription_ratio: number | null;
  appeals_lodged: number | null;
  appeals_successful: number | null;
  // Attendance
  att_year: string | null;
  overall_attendance_pct: number | null;
  persistent_absence_pct: number | null;
  suspension_rate: number | null;
  permanent_exclusion_rate: number | null;
  // Demographics
  fsm6_pct: number | null;
  eal_pct: number | null;
  sen_support_pct: number | null;
  ehcp_pct: number | null;
  idaci_score: number | null;
  // Parent View
  pv_snapshot_date: string | null;
  pv_responses: number | null;
  recommend_pct: number | null;
  happy_safe_pct: number | null;
  bullying_handled_pct: number | null;
  send_support_pct: number | null;
  behaviour_good_pct: number | null;
  communication_pct: number | null;
  concerns_handled_pct: number | null;
  learning_support_pct: number | null;
  // Workforce
  pupil_teacher_ratio: number | null;
  mean_teacher_salary: number | null;
  regional_pay_band: string | null;
  qts_pct: number | null;
  avg_sick_days: number | null;
  turnover_pct: number | null;
  live_vacancies_count: number | null;
  // Finance
  income_per_pupil: number | null;
  expenditure_per_pupil: number | null;
  teaching_spend_pct: number | null;
  supply_spend_per_pupil: number | null;
  in_year_balance_gbp: number | null;
  revenue_reserve_gbp: number | null;
  // Scores
  p1_academic: number | null;
  p2_sixthform_dest: number | null;
  p3_attendance_behav: number | null;
  p4_inclusion: number | null;
  p5_parent_view: number | null;
  p6_workforce_finance: number | null;
  contextual_delta_a8: number | null;
  similar_peer_median_a8: number | null;
  similar_peers_json: string | null;
  peer_summary: string | null;
}

export const BASE_SELECT = `
  SELECT
    s.urn, s.laestab, s.name, s.slug, s.status, s.phase, s.sector,
    s.school_type, s.admissions_policy, s.gender, s.age_low, s.age_high,
    s.has_sixth_form, s.trust_uid, s.trust_name, s.headteacher, s.capacity, s.roll,
    s.website_url, s.town, s.la_name, s.region, s.postcode, s.lat, s.lng, s.inspectorate,

    lin.predecessor_urn, lin.link_date AS predecessor_date, lin.note AS lineage_note,

    o.inspection_number, o.inspection_date, o.inspectorate AS ofsted_inspectorate,
    o.framework_version, o.legacy_overall_grade, o.report_card_json,
    o.safeguarding_met, o.report_url,

    k4.academic_year AS ks4_year, k4.release_stage AS ks4_stage, k4.cohort_size AS ks4_cohort,
    k4.attainment_8, k4.eng_maths_5_plus, k4.eng_maths_4_plus, k4.ebacc_entry_pct,
    k4.ebacc_aps, k4.disadv_a8, k4.non_disadv_a8, k4.sen_a8, k4.igcse_caveat,

    p8h.progress_8 AS p8_latest, p8h.academic_year AS p8_year,

    k5.academic_year AS ks5_year, k5.cohort_size AS ks5_cohort, k5.alevel_aps,
    k5.alevel_avg_grade, k5.aab_facilitating_pct, k5.academic_va,

    d4.sustained_overall_pct AS ks4_sustained_pct,
    d5.he_pct, d5.russell_group_pct, d5.oxbridge_pct,

    adm.entry_year AS adm_year, adm.pan, adm.first_pref_apps, adm.total_apps,
    adm.offers_made, adm.first_pref_offer_pct, adm.oversubscription_ratio,
    adm.appeals_lodged, adm.appeals_successful,

    att.academic_year AS att_year, att.overall_attendance_pct, att.persistent_absence_pct,
    att.suspension_rate, att.permanent_exclusion_rate,

    dem.fsm6_pct, dem.eal_pct, dem.sen_support_pct, dem.ehcp_pct, dem.idaci_score,

    pv.snapshot_date AS pv_snapshot_date, pv.responses AS pv_responses,
    pv.recommend_pct, pv.happy_safe_pct, pv.bullying_handled_pct, pv.send_support_pct,
    pv.behaviour_good_pct, pv.communication_pct, pv.concerns_handled_pct, pv.learning_support_pct,

    wf.pupil_teacher_ratio, wf.mean_teacher_salary, wf.regional_pay_band,
    wf.qts_pct, wf.avg_sick_days, wf.turnover_pct, wf.live_vacancies_count,

    fin.income_per_pupil, fin.expenditure_per_pupil, fin.teaching_spend_pct,
    fin.supply_spend_per_pupil, fin.in_year_balance_gbp, fin.revenue_reserve_gbp,

    sc.p1_academic, sc.p2_sixthform_dest, sc.p3_attendance_behav,
    sc.p4_inclusion, sc.p5_parent_view, sc.p6_workforce_finance,
    sc.contextual_delta_a8, sc.similar_peer_median_a8, sc.similar_peers_json, sc.peer_summary

  FROM schools s
  LEFT JOIN (
    SELECT urn, MIN(predecessor_urn) AS predecessor_urn, MAX(link_date) AS link_date, MAX(note) AS note
    FROM school_lineage
    WHERE link_type = 'Predecessor'
    GROUP BY urn
  ) lin ON lin.urn = s.urn
  LEFT JOIN ofsted_records o ON o.urn = s.urn AND o.is_latest = 1
  LEFT JOIN ks4_performance k4 ON k4.urn = s.urn
    AND k4.academic_year = (SELECT MAX(academic_year) FROM ks4_performance WHERE urn = s.urn)
  LEFT JOIN ks4_performance p8h ON p8h.urn = s.urn
    AND p8h.academic_year = (SELECT MAX(academic_year) FROM ks4_performance WHERE urn = s.urn AND progress_8 IS NOT NULL)
  LEFT JOIN ks5_performance k5 ON k5.urn = s.urn
    AND k5.academic_year = (SELECT MAX(academic_year) FROM ks5_performance WHERE urn = s.urn)
  LEFT JOIN destinations d4 ON d4.urn = s.urn AND d4.stage = 'ks4'
    AND d4.academic_year = (SELECT MAX(academic_year) FROM destinations WHERE urn = s.urn AND stage = 'ks4')
  LEFT JOIN destinations d5 ON d5.urn = s.urn AND d5.stage = 'ks5'
    AND d5.academic_year = (SELECT MAX(academic_year) FROM destinations WHERE urn = s.urn AND stage = 'ks5')
  LEFT JOIN admissions adm ON adm.urn = s.urn
    AND adm.entry_year = (SELECT MAX(entry_year) FROM admissions WHERE urn = s.urn)
  LEFT JOIN attendance_exclusions att ON att.urn = s.urn
    AND att.academic_year = (SELECT MAX(academic_year) FROM attendance_exclusions WHERE urn = s.urn)
  LEFT JOIN demographics dem ON dem.urn = s.urn
    AND dem.academic_year = (SELECT MAX(academic_year) FROM demographics WHERE urn = s.urn)
  LEFT JOIN parent_view pv ON pv.urn = s.urn
    AND pv.snapshot_date = (SELECT MAX(snapshot_date) FROM parent_view WHERE urn = s.urn)
  LEFT JOIN workforce wf ON wf.urn = s.urn
    AND wf.academic_year = (SELECT MAX(academic_year) FROM workforce WHERE urn = s.urn)
  LEFT JOIN finance fin ON fin.urn = s.urn
    AND fin.financial_year = (SELECT MAX(financial_year) FROM finance WHERE urn = s.urn)
  LEFT JOIN school_scores sc ON sc.urn = s.urn
`;

function parseOfsted(row: RawJoinedRow): OfstedSummary | null {
  if (!row.inspection_number || !row.framework_version) return null;
  let reportCardAreas: OfstedArea[] | null = null;
  let legacySubJudgements: string[] | null = null;
  let isiSummary: string | null = null;

  if (row.report_card_json) {
    try {
      const parsed = JSON.parse(row.report_card_json);
      if (row.framework_version === "report_card_2025" && Array.isArray(parsed)) {
        reportCardAreas = parsed as OfstedArea[];
      } else if (row.framework_version === "legacy_eif" && Array.isArray(parsed)) {
        legacySubJudgements = parsed as string[];
      } else if (row.framework_version === "isi_2023" && parsed && typeof parsed === "object") {
        isiSummary = parsed.summary ?? null;
      }
    } catch {
      // Ignore malformed JSON gracefully
    }
  }

  return {
    inspectionNumber: row.inspection_number,
    inspectionDate: row.inspection_date ?? "",
    inspectorate: row.ofsted_inspectorate ?? row.inspectorate,
    frameworkVersion: row.framework_version,
    legacyOverallGrade: row.legacy_overall_grade,
    reportCardAreas,
    legacySubJudgements,
    isiSummary,
    safeguardingMet: row.safeguarding_met !== 0,
    reportUrl:
      row.report_url ??
      (row.inspectorate === "ISI"
        ? "https://www.isi.net/reports/"
        : `https://reports.ofsted.gov.uk/provider/23/${row.urn}`),
  };
}

export function mapRowToSummary(row: RawJoinedRow, distanceMiles: number | null = null): SchoolSummary {
  return {
    urn: row.urn,
    laestab: row.laestab,
    name: row.name,
    slug: row.slug,
    status: row.status,
    phase: row.phase,
    sector: row.sector,
    schoolType: row.school_type,
    admissionsPolicy: row.admissions_policy,
    gender: row.gender,
    ageLow: row.age_low,
    ageHigh: row.age_high,
    hasSixthForm: Boolean(row.has_sixth_form),
    trustUid: row.trust_uid,
    trustName: row.trust_name,
    headteacher: row.headteacher,
    capacity: row.capacity,
    roll: row.roll,
    websiteUrl: row.website_url,
    town: row.town,
    laName: row.la_name,
    region: row.region,
    postcode: row.postcode,
    lat: row.lat,
    lng: row.lng,
    distanceMiles,
    inspectorate: row.inspectorate,
    predecessorUrn: row.predecessor_urn,
    predecessorDate: row.predecessor_date,
    ofsted: parseOfsted(row),
    ks4: row.ks4_year
      ? {
          academicYear: row.ks4_year,
          releaseStage: row.ks4_stage ?? "provisional",
          cohortSize: row.ks4_cohort,
          attainment8: row.attainment_8,
          progress8Latest: row.p8_latest,
          progress8Year: row.p8_year,
          engMaths5Plus: row.eng_maths_5_plus,
          engMaths4Plus: row.eng_maths_4_plus,
          ebaccEntryPct: row.ebacc_entry_pct,
          ebaccAps: row.ebacc_aps,
          disadvA8: row.disadv_a8,
          nonDisadvA8: row.non_disadv_a8,
          senA8: row.sen_a8,
          igcseCaveat: Boolean(row.igcse_caveat),
        }
      : null,
    ks5: row.ks5_year
      ? {
          academicYear: row.ks5_year,
          cohortSize: row.ks5_cohort,
          alevelAps: row.alevel_aps,
          alevelAvgGrade: row.alevel_avg_grade,
          aabFacilitatingPct: row.aab_facilitating_pct,
          academicVa: row.academic_va,
        }
      : null,
    destinations:
      row.ks4_sustained_pct !== null || row.he_pct !== null
        ? {
            ks4SustainedPct: row.ks4_sustained_pct,
            hePct: row.he_pct,
            russellGroupPct: row.russell_group_pct,
            oxbridgePct: row.oxbridge_pct,
          }
        : null,
    admissions: row.adm_year
      ? {
          entryYear: row.adm_year,
          pan: row.pan,
          firstPrefApps: row.first_pref_apps,
          totalApps: row.total_apps,
          offersMade: row.offers_made,
          firstPrefOfferPct: row.first_pref_offer_pct,
          oversubscriptionRatio: row.oversubscription_ratio,
          appealsLodged: row.appeals_lodged,
          appealsSuccessful: row.appeals_successful,
        }
      : null,
    attendance: row.att_year
      ? {
          academicYear: row.att_year,
          overallAttendancePct: row.overall_attendance_pct,
          persistentAbsencePct: row.persistent_absence_pct,
          suspensionRate: row.suspension_rate,
          permanentExclusionRate: row.permanent_exclusion_rate,
        }
      : null,
    demographics:
      row.fsm6_pct !== null ||
      row.eal_pct !== null ||
      row.sen_support_pct !== null ||
      row.ehcp_pct !== null ||
      row.idaci_score !== null
        ? {
            fsm6Pct: row.fsm6_pct,
            ealPct: row.eal_pct,
            senSupportPct: row.sen_support_pct,
            ehcpPct: row.ehcp_pct,
            idaciScore: row.idaci_score,
          }
        : null,
    parentView:
      row.pv_responses !== null
        ? {
            snapshotDate: row.pv_snapshot_date ?? "",
            responses: row.pv_responses,
            recommendPct: row.recommend_pct,
            happySafePct: row.happy_safe_pct,
            bullyingHandledPct: row.bullying_handled_pct,
            sendSupportPct: row.send_support_pct,
            behaviourGoodPct: row.behaviour_good_pct,
            communicationPct: row.communication_pct,
            concernsHandledPct: row.concerns_handled_pct,
            learningSupportPct: row.learning_support_pct,
          }
        : null,
    workforce:
      row.pupil_teacher_ratio !== null ||
      row.mean_teacher_salary !== null ||
      row.avg_sick_days !== null ||
      row.turnover_pct !== null
        ? {
            pupilTeacherRatio: row.pupil_teacher_ratio,
            meanTeacherSalary: row.mean_teacher_salary,
            regionalPayBand: row.regional_pay_band,
            qtsPct: row.qts_pct,
            avgSickDays: row.avg_sick_days,
            turnoverPct: row.turnover_pct,
            liveVacanciesCount: row.live_vacancies_count ?? 0,
          }
        : null,
    finance:
      row.income_per_pupil !== null
        ? {
            incomePerPupil: row.income_per_pupil,
            expenditurePerPupil: row.expenditure_per_pupil,
            teachingSpendPct: row.teaching_spend_pct,
            supplySpendPerPupil: row.supply_spend_per_pupil,
            inYearBalanceGbp: row.in_year_balance_gbp,
            revenueReserveGbp: row.revenue_reserve_gbp,
          }
        : null,
    scores: {
      p1: row.p1_academic,
      p2: row.p2_sixthform_dest,
      p3: row.p3_attendance_behav,
      p4: row.p4_inclusion,
      p5: row.p5_parent_view,
      p6: row.p6_workforce_finance,
      contextualDeltaA8: row.contextual_delta_a8,
      similarPeerMedianA8: row.similar_peer_median_a8,
      peerSummary: row.peer_summary,
    },
  };
}

export function haversineMiles(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 3958.8; // Earth radius in miles
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.asin(Math.sqrt(a)) * 10) / 10;
}

export interface SearchParams {
  q?: string;
  postcode?: string;
  radiusMiles?: number;
  sector?: "all" | "state" | "independent";
  region?: string;
  excludeSelective?: boolean;
  sixthFormOnly?: boolean;
  topFairOnly?: boolean;
  strongSentimentOnly?: boolean;
  sort?: "score" | "sentiment";
  limit?: number;
  offset?: number;
}

export interface CoverageStats {
  totalSchools: number;
  stateSchools: number;
  independentSchools: number;
  totalTrusts: number;
  datasetsCount: number;
}

export interface RegionCount {
  region: string;
  count: number;
}

let qCacheVer = "";
let cachedTotalOpen: number | null = null;
let cachedCoverageStats: CoverageStats | null = null;
let cachedRegions: string[] | null = null;
let cachedRegionCounts: RegionCount[] | null = null;
let cachedTrusts: TrustSummary[] | null = null;
let cachedDataFreshness: DataFreshnessItem[] | null = null;
let cachedSitemapSchools: SitemapSchoolEntry[] | null = null;
let cachedSiteUpdatesHub: SiteUpdateHubData | null = null;
const cachedFacetSearch = new Map<string, { schools: SchoolSummary[]; totalMatched: number }>();

function ensureQueryCacheFresh(): void {
  const ver = getDbVersion();
  if (ver !== qCacheVer) {
    qCacheVer = ver;
    cachedTotalOpen = null;
    cachedCoverageStats = null;
    cachedRegions = null;
    cachedRegionCounts = null;
    cachedTrusts = null;
    cachedDataFreshness = null;
    cachedSitemapSchools = null;
    cachedSiteUpdatesHub = null;
    cachedFacetSearch.clear();
  }
}

export function getTotalOpenSchools(): number {
  ensureQueryCacheFresh();
  if (cachedTotalOpen !== null) return cachedTotalOpen;
  const db = getDb();
  const row = db
    .prepare("SELECT COUNT(*) AS cnt FROM schools WHERE status = 'Open'")
    .get() as { cnt: number };
  cachedTotalOpen = row.cnt;
  return cachedTotalOpen;
}

export function getCoverageStats(): CoverageStats {
  ensureQueryCacheFresh();
  if (cachedCoverageStats !== null) return cachedCoverageStats;
  const db = getDb();
  const schoolRow = db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN sector = 'state' THEN 1 ELSE 0 END) AS state_cnt,
        SUM(CASE WHEN sector = 'independent' THEN 1 ELSE 0 END) AS indep_cnt,
        COUNT(DISTINCT CASE WHEN trust_uid IS NOT NULL AND trust_uid != '' THEN trust_uid END) AS trusts_cnt
       FROM schools
       WHERE status = 'Open'`
    )
    .get() as {
    total: number;
    state_cnt: number | null;
    indep_cnt: number | null;
    trusts_cnt: number | null;
  };
  cachedTotalOpen = schoolRow.total;
  cachedCoverageStats = {
    totalSchools: schoolRow.total,
    stateSchools: schoolRow.state_cnt ?? 0,
    independentSchools: schoolRow.indep_cnt ?? 0,
    totalTrusts: schoolRow.trusts_cnt ?? 0,
    datasetsCount: 10,
  };
  return cachedCoverageStats;
}

export function getRegionCounts(): RegionCount[] {
  ensureQueryCacheFresh();
  if (cachedRegionCounts !== null) return cachedRegionCounts;
  const db = getDb();
  cachedRegionCounts = db
    .prepare(
      `SELECT region, COUNT(*) AS count
       FROM schools
       WHERE status = 'Open' AND region IS NOT NULL AND region != ''
       GROUP BY region
       ORDER BY count DESC, region ASC`
    )
    .all() as RegionCount[];
  return cachedRegionCounts;
}

export function getHomeInitialData(limit = 15): {
  schools: SchoolSummary[];
  totalOpenSchools: number;
  coverageStats: CoverageStats;
  regions: string[];
  regionCounts: RegionCount[];
} {
  ensureQueryCacheFresh();
  const coverageStats = getCoverageStats();
  const regions = getRegions();
  const regionCounts = getRegionCounts();
  const { schools } = searchSchools({ limit });
  return {
    schools,
    totalOpenSchools: coverageStats.totalSchools,
    coverageStats,
    regions,
    regionCounts,
  };
}

export function searchSchoolAutocomplete(
  q: string,
  limit = 15
): Array<{ urn: string; name: string; laName: string; sector: string }> {
  const db = getDb();
  const clean = q.trim();
  if (!clean) {
    return db
      .prepare(
        `SELECT s.urn, s.name, s.la_name AS laName, s.sector
         FROM schools s
         LEFT JOIN school_scores sc ON sc.urn = s.urn
         WHERE s.status = 'Open'
         ORDER BY COALESCE(sc.p1_academic, 0) DESC, s.name ASC
         LIMIT ?`
      )
      .all(limit) as Array<{ urn: string; name: string; laName: string; sector: string }>;
  }

  const tokens = clean
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => `${t}*`);
  if (tokens.length === 0) return [];

  return db
    .prepare(
      `SELECT s.urn, s.name, s.la_name AS laName, s.sector
       FROM schools s
       WHERE s.status = 'Open'
         AND s.urn IN (SELECT urn FROM schools_fts WHERE schools_fts MATCH ?)
       ORDER BY s.name ASC
       LIMIT ?`
    )
    .all(tokens.join(" "), limit) as Array<{
    urn: string;
    name: string;
    laName: string;
    sector: string;
  }>;
}

export function lookupPostcode(raw: string): { postcode: string; lat: number; lng: number; laName: string | null } | null {
  const db = getDb();
  const norm = raw.replace(/\s+/g, "").toUpperCase();
  if (!norm) return null;

  const exact = db
    .prepare("SELECT postcode, lat, lng, la_name FROM postcodes WHERE postcode_norm = ? LIMIT 1")
    .get(norm) as { postcode: string; lat: number; lng: number; la_name: string | null } | undefined;
  if (exact) return { postcode: exact.postcode, lat: exact.lat, lng: exact.lng, laName: exact.la_name };

  // Fallback to outcode (e.g. 'CR05PL' -> 'CR0', 'SW1A1AA' -> 'SW1A') and progressive prefix centroids
  const outcodeMatch = raw.trim().toUpperCase().match(/^([A-Z]{1,2}\d[A-Z\d]?)/);
  const candidates: string[] = [];
  if (outcodeMatch) {
    const oc = outcodeMatch[1];
    candidates.push(oc);
    if (/[A-Z]$/.test(oc) && oc.length >= 3) {
      candidates.push(oc.slice(0, -1)); // e.g. SW1A -> SW1
    }
    const areaMatch = oc.match(/^([A-Z]{1,2}\d)/);
    if (areaMatch && !candidates.includes(areaMatch[1])) {
      candidates.push(areaMatch[1]);
    }
  } else if (/^[A-Z]{1,2}\d?$/.test(norm)) {
    candidates.push(norm);
  }

  for (const prefix of candidates) {
    const out = db
      .prepare("SELECT postcode, lat, lng, la_name FROM postcodes WHERE postcode_norm = ? LIMIT 1")
      .get(prefix) as { postcode: string; lat: number; lng: number; la_name: string | null } | undefined;
    if (out) return { postcode: out.postcode, lat: out.lat, lng: out.lng, laName: out.la_name };

    const agg = db
      .prepare(
        "SELECT AVG(lat) AS lat, AVG(lng) AS lng, MAX(la_name) AS la_name, COUNT(*) AS cnt FROM postcodes WHERE postcode_norm LIKE ?"
      )
      .get(`${prefix}%`) as { lat: number | null; lng: number | null; la_name: string | null; cnt: number } | undefined;
    if (agg && agg.cnt > 0 && agg.lat !== null && agg.lng !== null) {
      return {
        postcode: prefix,
        lat: Math.round(agg.lat * 1e6) / 1e6,
        lng: Math.round(agg.lng * 1e6) / 1e6,
        laName: agg.la_name,
      };
    }
  }
  return null;
}

export function searchSchools(params: SearchParams = {}): {
  schools: SchoolSummary[];
  totalMatched: number;
  resolvedPostcode: { postcode: string; lat: number; lng: number; laName: string | null } | null;
} {
  ensureQueryCacheFresh();
  const isCacheableFacet =
    !params.q &&
    !params.postcode &&
    (!params.offset || params.offset === 0) &&
    Boolean(params.limit && params.limit > 0);

  const reqLimit = params.limit && params.limit > 0 ? params.limit : 0;
  const sortMode = params.sort === "sentiment" ? "sentiment" : "score";
  const facetKey = isCacheableFacet
    ? `${reqLimit}|${params.sector || "all"}|${params.region || "all"}|${params.excludeSelective ? 1 : 0}|${params.sixthFormOnly ? 1 : 0}|${params.topFairOnly ? 1 : 0}|${params.strongSentimentOnly ? 1 : 0}|${sortMode}`
    : "";
  if (isCacheableFacet && cachedFacetSearch.has(facetKey)) {
    const hit = cachedFacetSearch.get(facetKey)!;
    return { schools: hit.schools, totalMatched: hit.totalMatched, resolvedPostcode: null };
  }

  const db = getDb();
  const whereClauses: string[] = ["s.status = 'Open'"];
  const bindValues: unknown[] = [];

  if (params.sector && params.sector !== "all") {
    whereClauses.push("s.sector = ?");
    bindValues.push(params.sector);
  }
  if (params.region && params.region !== "all") {
    whereClauses.push("s.region = ?");
    bindValues.push(params.region);
  }
  if (params.excludeSelective) {
    whereClauses.push("s.admissions_policy NOT LIKE 'Selective%'");
  }
  if (params.sixthFormOnly) {
    whereClauses.push("s.has_sixth_form = 1");
  }
  if (params.topFairOnly) {
    whereClauses.push("sc.contextual_delta_a8 >= 5");
  }

  const needsParentViewJoin = Boolean(params.strongSentimentOnly || sortMode === "sentiment");
  if (params.strongSentimentOnly) {
    whereClauses.push("pv.responses >= 20 AND pv.recommend_pct >= 85");
  }

  // Check if postcode resolves to UK postcode coordinates for radius search
  const pcQuery = (params.postcode || "").trim();
  const resolvedPostcode = pcQuery ? lookupPostcode(pcQuery) : null;

  if (resolvedPostcode && params.radiusMiles && params.radiusMiles > 0) {
    const latDelta = params.radiusMiles / 69.0;
    const lngDelta = params.radiusMiles / (69.0 * Math.cos((resolvedPostcode.lat * Math.PI) / 180));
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

  // Full-text FTS5 search if text query present
  const q = (params.q || "").trim();
  if (q) {
    const tokens = q
      .replace(/[^\w\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => `${t}*`);
    if (tokens.length > 0) {
      whereClauses.push("s.urn IN (SELECT urn FROM schools_fts WHERE schools_fts MATCH ?)");
      bindValues.push(tokens.join(" "));
    }
  }

  const parentViewJoinSql = needsParentViewJoin
    ? `LEFT JOIN parent_view pv ON pv.urn = s.urn
         AND pv.snapshot_date = (SELECT MAX(snapshot_date) FROM parent_view WHERE urn = s.urn)`
    : "";

  const orderBySql =
    sortMode === "sentiment"
      ? `CASE WHEN pv.responses >= 10 AND pv.recommend_pct IS NOT NULL THEN pv.recommend_pct ELSE -1 END DESC,
         COALESCE(pv.responses, 0) DESC,
         COALESCE(sc.p1_academic, 0) DESC,
         s.name ASC`
      : `COALESCE(sc.p1_academic, 0) DESC, s.name ASC`;

  // Phase 1: Ultra-fast lightweight URN + coordinate scan (skips 10-table join for non-returned rows!)
  const candidateRows = db
    .prepare(
      `SELECT s.urn, s.lat, s.lng
       FROM schools s
       LEFT JOIN school_scores sc ON sc.urn = s.urn
       ${parentViewJoinSql}
       WHERE ${whereClauses.join(" AND ")}
       ORDER BY ${orderBySql}`
    )
    .all(...bindValues) as Array<{ urn: string; lat: number | null; lng: number | null }>;

  const filteredCandidates: Array<{ urn: string; dist: number | null }> = [];
  for (const c of candidateRows) {
    let dist: number | null = null;
    if (resolvedPostcode && c.lat !== null && c.lng !== null) {
      dist = haversineMiles(resolvedPostcode.lat, resolvedPostcode.lng, c.lat, c.lng);
      if (params.radiusMiles && dist > params.radiusMiles) {
        continue;
      }
    }
    filteredCandidates.push({ urn: c.urn, dist });
  }

  const totalMatched = filteredCandidates.length;
  const offset = Math.max(0, params.offset ?? 0);
  const limit = reqLimit > 0 ? reqLimit : totalMatched;
  const pageCandidates = filteredCandidates.slice(offset, offset + limit);

  if (pageCandidates.length === 0) {
    return { schools: [], totalMatched, resolvedPostcode };
  }

  // Phase 2: Hydrate full 10-table BASE_SELECT ONLY for the sliced page of URNs
  const urns = pageCandidates.map((c) => c.urn);
  const placeholders = urns.map(() => "?").join(",");
  const fullRows = db
    .prepare(`${BASE_SELECT} WHERE s.urn IN (${placeholders})`)
    .all(...urns) as RawJoinedRow[];

  const byUrn = new Map(fullRows.map((r) => [r.urn, r]));
  const sliced: SchoolSummary[] = [];
  for (const c of pageCandidates) {
    const raw = byUrn.get(c.urn);
    if (raw) {
      sliced.push(mapRowToSummary(raw, c.dist));
    }
  }

  if (isCacheableFacet && reqLimit > 0 && reqLimit <= 250) {
    if (cachedFacetSearch.size >= 48) {
      const oldestKey = cachedFacetSearch.keys().next().value;
      if (oldestKey !== undefined) cachedFacetSearch.delete(oldestKey);
    }
    cachedFacetSearch.set(facetKey, { schools: sliced, totalMatched });
  }

  return { schools: sliced, totalMatched, resolvedPostcode };
}

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

function formatMonthYear(year: number, month1To12: number): string {
  const m = SHORT_MONTHS[Math.max(0, Math.min(11, month1To12 - 1))];
  return `${m} ${year}`;
}

function parseFlexibleDate(raw: string | null | undefined): {
  dateLabel: string;
  sortKey: string;
} | null {
  if (!raw) return null;
  const s = raw.trim();
  if (!s) return null;

  // ISO: YYYY-MM-DD or YYYY-MM-DDTHH:MM:SSZ
  const iso = s.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  if (iso) {
    const y = Number(iso[1]);
    const m = Number(iso[2]);
    const d = Number(iso[3] ?? "15");
    if (y >= 1990 && m >= 1 && m <= 12) {
      return {
        dateLabel: formatMonthYear(y, m),
        sortKey: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      };
    }
  }

  // UK: DD/MM/YYYY or DD-MM-YYYY
  const uk = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (uk) {
    const d = Number(uk[1]);
    const m = Number(uk[2]);
    const y = Number(uk[3]);
    if (y >= 1990 && m >= 1 && m <= 12) {
      return {
        dateLabel: formatMonthYear(y, m),
        sortKey: `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`,
      };
    }
  }

  // Range e.g. "2024–2026"
  const range = s.match(/(\d{4})[–-](\d{4})/);
  if (range) {
    const endY = Number(range[2]);
    return {
      dateLabel: `${range[1]}–${range[2]}`,
      sortKey: `${endY}-01-01`,
    };
  }

  return null;
}

function academicYearEndYear(academicYear: string | null | undefined): number | null {
  if (!academicYear) return null;
  const m = academicYear.match(/^(\d{4})\/(\d{2})$/);
  if (!m) return null;
  return Number(m[1]) + 1;
}

function buildOfficialUpdatesFeed(
  summary: SchoolSummary,
  lineageNote: string | null,
  parentViewSnapshot: string | null,
  freshnessBySource: Map<string, DataFreshnessItem>,
  changeEvents: Array<{
    eventId: number;
    eventType: string;
    summary: string;
    detectedAt: string;
  }>
): OfficialUpdateEvent[] {
  const events: OfficialUpdateEvent[] = [];

  // 1. Live ETL detected change events (headteacher, MAT transfer, Ofsted change, etc.)
  for (const ce of changeEvents) {
    const parsed = parseFlexibleDate(ce.detectedAt);
    events.push({
      id: `change-${ce.eventId}`,
      dateLabel: parsed?.dateLabel ?? "Recent",
      sortKey: parsed?.sortKey ?? "2026-12-01",
      category: "register",
      categoryLabel: "Official Change",
      title: ce.summary,
      detail: `Detected automatically during daily DfE / Ofsted ETL sync (${ce.eventType}).`,
      sourceLabel: "Official GIAS Record ↗",
      sourceUrl: `https://get-information-schools.service.gov.uk/Establishments/Establishment/Details/${summary.urn}`,
    });
  }

  // 2. Ofsted Report Card / Legacy EIF / ISI Inspection
  if (summary.ofsted) {
    const o = summary.ofsted;
    const parsed = parseFlexibleDate(o.inspectionDate);
    if (o.frameworkVersion === "report_card_2025") {
      events.push({
        id: `ofsted-rc-${summary.urn}`,
        dateLabel: parsed?.dateLabel ?? "Nov 2026",
        sortKey: parsed?.sortKey ?? "2026-10-31",
        category: "inspection",
        categoryLabel: "Ofsted Report Card",
        title: "New Ofsted Report Card published",
        detail: `Multi-area Ofsted Report Card synced${
          o.safeguardingMet === true
            ? " (Safeguarding standards: Met)"
            : o.safeguardingMet === false
              ? " (Safeguarding standards: Not Met)"
              : ""
        }.`,
        sourceLabel: "View Official Ofsted Report ↗",
        sourceUrl: o.reportUrl ?? freshnessBySource.get("ofsted")?.sourceUrl ?? null,
      });
    } else if (o.frameworkVersion === "legacy_eif") {
      events.push({
        id: `ofsted-eif-${summary.urn}`,
        dateLabel: parsed?.dateLabel ?? "Ofsted Record",
        sortKey: parsed?.sortKey ?? "2024-06-01",
        category: "inspection",
        categoryLabel: "Ofsted Inspection",
        title: `Ofsted inspection report published${o.legacyOverallGrade ? `: ${o.legacyOverallGrade}` : ""}`,
        detail: `${
          o.inspectionNumber ? `Inspection #${o.inspectionNumber} ` : "Inspection "
        }recorded under Ofsted EIF framework${o.inspectionDate ? ` (${o.inspectionDate})` : ""}.`,
        sourceLabel: "View Official Ofsted Report ↗",
        sourceUrl: o.reportUrl ?? freshnessBySource.get("ofsted")?.sourceUrl ?? null,
      });
    } else if (o.frameworkVersion === "isi_2023") {
      events.push({
        id: `isi-${summary.urn}`,
        dateLabel: parsed?.dateLabel ?? "2024–2026",
        sortKey: parsed?.sortKey ?? "2026-01-01",
        category: "inspection",
        categoryLabel: "ISI Inspection",
        title: "ISI independent school inspection profile synced",
        detail:
          "Inspected by the Independent Schools Inspectorate (ISI); statutory Independent School Standards monitored.",
        sourceLabel: "View ISI Reports ↗",
        sourceUrl: o.reportUrl ?? "https://www.isi.net/reports/",
      });
    }
  }

  // 4. KS4 GCSE Results Release
  if (summary.ks4) {
    const k4 = summary.ks4;
    const endYear = academicYearEndYear(k4.academicYear) ?? 2026;
    const isProv = (k4.releaseStage ?? "").toLowerCase().includes("prov");
    const relYear = isProv ? endYear : endYear + 1;
    const relMonth = isProv ? 10 : 2;
    const stageLabel = isProv ? "Provisional" : "Final";
    const ks4Detail = k4.igcseCaveat
      ? "DfE KS4 release recorded (note: IGCSEs taken by independent schools are excluded from Attainment 8)."
      : [
          k4.attainment8 != null ? `Attainment 8: ${k4.attainment8.toFixed(1)}` : "",
          k4.engMaths5Plus != null ? `English & Maths 5+: ${k4.engMaths5Plus}%` : "",
          k4.cohortSize != null ? `${k4.cohortSize} pupils` : "",
        ]
          .filter(Boolean)
          .join(" · ") + ".";

    events.push({
      id: `ks4-${summary.urn}-${k4.academicYear}`,
      dateLabel: formatMonthYear(relYear, relMonth),
      sortKey: `${relYear}-${String(relMonth).padStart(2, "0")}-18`,
      category: "exams",
      categoryLabel: "DfE GCSE Results",
      title: `${k4.academicYear} ${stageLabel} GCSE results added`,
      detail: ks4Detail,
      sourceLabel: "DfE Compare School Performance ↗",
      sourceUrl: `https://www.compare-school-performance.service.gov.uk/school/${summary.urn}`,
    });
  }

  // 5. Ofsted Parent View Snapshot
  if (summary.parentView && summary.parentView.responses > 0) {
    const pv = summary.parentView;
    const pvDate = parseFlexibleDate(parentViewSnapshot) ?? {
      dateLabel: "Sep 2026",
      sortKey: "2026-09-07",
    };
    const pvParts = [
      pv.recommendPct != null ? `${pv.recommendPct}% would recommend` : "",
      pv.happySafePct != null ? `${pv.happySafePct}% report child feels happy & safe` : "",
      `${pv.responses.toLocaleString()} parent responses`,
    ].filter(Boolean);
    events.push({
      id: `pv-${summary.urn}`,
      dateLabel: pvDate.dateLabel,
      sortKey: pvDate.sortKey,
      category: "parent_view",
      categoryLabel: "Parent View",
      title: "Ofsted Parent View survey snapshot updated",
      detail: `${pvParts.join(" · ")}.`,
      sourceLabel: "View Ofsted Parent View ↗",
      sourceUrl: `https://parentview.ofsted.gov.uk/parent-view-results/survey/result/${summary.urn}/current`,
    });
  }

  // 6. Teaching Vacancies highlight (when live vacancies recorded)
  if (summary.workforce && summary.workforce.liveVacanciesCount > 0) {
    const n = summary.workforce.liveVacanciesCount;
    events.push({
      id: `vacancies-${summary.urn}`,
      dateLabel: "Nov 2026",
      sortKey: "2026-11-12",
      category: "workforce",
      categoryLabel: "Teaching Vacancies",
      title: `${n} teaching ${n === 1 ? "vacancy" : "vacancies"} recorded in DfE Workforce / Teaching Vacancies`,
      detail:
        "Review active department roles, contract terms, and staffing ratios before applying.",
      sourceLabel: "DfE Teaching Vacancies ↗",
      sourceUrl: "https://teaching-vacancies.service.gov.uk/",
    });
  }

  // 7. Attendance & Behaviour Release
  if (summary.attendance) {
    const att = summary.attendance;
    const endYear = academicYearEndYear(att.academicYear) ?? 2026;
    const attParts = [
      att.overallAttendancePct != null ? `Overall attendance: ${att.overallAttendancePct}%` : "",
      att.persistentAbsencePct != null
        ? `Persistent absence: ${att.persistentAbsencePct.toFixed(1)}%`
        : "",
      att.suspensionRate != null ? `Suspension rate: ${att.suspensionRate.toFixed(1)}%` : "",
    ].filter(Boolean);
    events.push({
      id: `att-${summary.urn}-${att.academicYear}`,
      dateLabel: formatMonthYear(endYear, 7),
      sortKey: `${endYear}-07-20`,
      category: "attendance",
      categoryLabel: "Attendance & Behaviour",
      title: `${att.academicYear} Attendance & Behaviour statistics updated`,
      detail: `${attParts.join(" · ")}.`,
      sourceLabel: "DfE Attendance Release ↗",
      sourceUrl: freshnessBySource.get("absence_exclusions")?.sourceUrl ?? null,
    });
  }

  // 8. Year 7 Admissions & Chances of Getting In
  if (summary.admissions) {
    const a = summary.admissions;
    const yr = a.entryYear;
    const nextShort = String(yr + 1).slice(-2);
    const admParts = [
      a.firstPrefApps != null ? `${a.firstPrefApps.toLocaleString()} 1st-pref applications` : "",
      a.pan != null
        ? `${a.pan.toLocaleString()} places (PAN)`
        : a.offersMade != null
          ? `${a.offersMade.toLocaleString()} offers made`
          : "",
      a.firstPrefOfferPct != null ? `${a.firstPrefOfferPct}% 1st-pref offer rate` : "",
      a.oversubscriptionRatio != null ? `${a.oversubscriptionRatio}× ratio` : "",
    ].filter(Boolean);
    events.push({
      id: `adm-${summary.urn}-${yr}`,
      dateLabel: formatMonthYear(yr, 6),
      sortKey: `${yr}-06-15`,
      category: "admissions",
      categoryLabel: "Chances of Getting In",
      title: `${yr}/${nextShort} Year 7 Admissions & Oversubscription data updated`,
      detail: `${admParts.join(" · ")}.`,
      sourceLabel: "DfE Admissions Release ↗",
      sourceUrl: freshnessBySource.get("admissions")?.sourceUrl ?? null,
    });
  }

  // 9. School Workforce Census Release
  if (summary.workforce) {
    const w = summary.workforce;
    const wfParts = [
      w.pupilTeacherRatio != null ? `Pupil:teacher ratio ${w.pupilTeacherRatio.toFixed(1)}:1` : "",
      w.meanTeacherSalary != null ? `mean salary £${Math.round(w.meanTeacherSalary).toLocaleString()}` : "",
      w.avgSickDays != null ? `avg sickness ${w.avgSickDays} days/yr` : "",
      w.qtsPct != null ? `${w.qtsPct}% QTS` : "",
    ].filter(Boolean);
    events.push({
      id: `wf-${summary.urn}`,
      dateLabel: "Jun 2026",
      sortKey: "2026-06-05",
      category: "workforce",
      categoryLabel: "Staffing & Pay",
      title: "School Workforce Census staffing & pay snapshot updated",
      detail: `${wfParts.join(" · ")}.`,
      sourceLabel: "DfE Workforce Census ↗",
      sourceUrl: freshnessBySource.get("workforce")?.sourceUrl ?? null,
    });
  }

  // 10. KS5 16–18 A-Level Release
  if (summary.ks5) {
    const k5 = summary.ks5;
    const endYear = academicYearEndYear(k5.academicYear) ?? 2025;
    const ks5Parts = [
      k5.alevelAvgGrade ? `Average A-Level grade: ${k5.alevelAvgGrade}` : "",
      k5.alevelAps != null ? `APS ${k5.alevelAps}` : "",
      k5.cohortSize != null ? `${k5.cohortSize} sixth-form students` : "",
    ].filter(Boolean);
    events.push({
      id: `ks5-${summary.urn}-${k5.academicYear}`,
      dateLabel: formatMonthYear(endYear, 10),
      sortKey: `${endYear}-10-16`,
      category: "exams",
      categoryLabel: "DfE A-Level Results",
      title: `${k5.academicYear} A-Level & 16–18 results published`,
      detail: `${ks5Parts.join(" · ")}.`,
      sourceLabel: "DfE 16–18 Performance ↗",
      sourceUrl: freshnessBySource.get("ks5")?.sourceUrl ?? null,
    });
  }

  // 11. Academy Conversion / Predecessor URN Lineage
  if (summary.predecessorUrn) {
    const linDate = parseFlexibleDate(summary.predecessorDate);
    events.push({
      id: `lineage-${summary.urn}-${summary.predecessorUrn}`,
      dateLabel: linDate?.dateLabel ?? "Historical",
      sortKey: linDate?.sortKey ?? "2015-01-01",
      category: "register",
      categoryLabel: "URN Continuity",
      title: `Predecessor school linked (URN ${summary.predecessorUrn})`,
      detail:
        lineageNote ||
        "Predecessor school linked automatically via DfE GIAS to preserve multi-year history across academy conversion.",
      sourceLabel: "Predecessor GIAS Record ↗",
      sourceUrl: `https://get-information-schools.service.gov.uk/Establishments/Establishment/Details/${summary.predecessorUrn}`,
    });
  }

  events.sort((a, b) => b.sortKey.localeCompare(a.sortKey));
  return events;
}

export function getSchoolProfile(slugOrUrn: string): SchoolProfile | null {
  const db = getDb();
  const urnCandidate = slugOrUrn.split("-")[0];
  const row = db
    .prepare(`${BASE_SELECT} WHERE s.slug = ? OR s.urn = ? LIMIT 1`)
    .get(slugOrUrn, urnCandidate) as RawJoinedRow | undefined;

  if (!row) return null;

  const summary = mapRowToSummary(row);

  const ks4History = db
    .prepare(
      `SELECT academic_year AS academicYear, attainment_8 AS attainment8, progress_8 AS progress8, eng_maths_5_plus AS engMaths5Plus
       FROM ks4_performance WHERE urn = ? ORDER BY academic_year ASC`
    )
    .all(row.urn) as Ks4HistoryPoint[];

  const admissionsHistory = db
    .prepare(
      `SELECT entry_year AS entryYear, pan, first_pref_apps AS firstPrefApps, total_apps AS totalApps,
              offers_made AS offersMade, first_pref_offer_pct AS firstPrefOfferPct, oversubscription_ratio AS oversubscriptionRatio
       FROM admissions WHERE urn = ? ORDER BY entry_year ASC`
    )
    .all(row.urn) as AdmissionsHistoryPoint[];

  const pvSnapRow = db
    .prepare("SELECT MAX(snapshot_date) AS snap FROM parent_view WHERE urn = ?")
    .get(row.urn) as { snap: string | null } | undefined;

  const changeEvents = db
    .prepare(
      `SELECT event_id AS eventId, event_type AS eventType, summary, detected_at AS detectedAt
       FROM school_change_events WHERE urn = ? ORDER BY detected_at DESC LIMIT 10`
    )
    .all(row.urn) as Array<{
    eventId: number;
    eventType: string;
    summary: string;
    detectedAt: string;
  }>;

  const freshnessBySource = new Map(getDataFreshness().map((f) => [f.sourceKey, f]));
  const officialUpdates = buildOfficialUpdatesFeed(
    summary,
    row.lineage_note,
    pvSnapRow?.snap ?? null,
    freshnessBySource,
    changeEvents
  );

  const giasSyncRaw = freshnessBySource.get("gias")?.lastSyncedAt;
  const giasParsed = parseFlexibleDate(giasSyncRaw);
  const giasVerifiedAt = giasParsed?.dateLabel ?? "Dec 2026";
  const lastSubstantiveUpdate =
    officialUpdates[0]?.sortKey ?? giasParsed?.sortKey ?? "2026-10-18";

  let similarPeers: SimilarPeerCard[] = [];
  if (row.similar_peers_json) {
    try {
      const peerUrns = JSON.parse(row.similar_peers_json) as string[];
      if (Array.isArray(peerUrns) && peerUrns.length > 0) {
        const topUrns = peerUrns.slice(0, 6);
        const placeholders = topUrns.map(() => "?").join(",");
        similarPeers = db
          .prepare(
            `SELECT s.urn, s.slug, s.name, s.la_name AS laName, k4.attainment_8 AS attainment8,
                    dem.fsm6_pct AS fsm6Pct, sc.contextual_delta_a8 AS contextualDeltaA8
             FROM schools s
             LEFT JOIN ks4_performance k4 ON k4.urn = s.urn
               AND k4.academic_year = (SELECT MAX(academic_year) FROM ks4_performance WHERE urn = s.urn)
             LEFT JOIN demographics dem ON dem.urn = s.urn
               AND dem.academic_year = (SELECT MAX(academic_year) FROM demographics WHERE urn = s.urn)
             LEFT JOIN school_scores sc ON sc.urn = s.urn
             WHERE s.urn IN (${placeholders})
             ORDER BY k4.attainment_8 DESC`
          )
          .all(...topUrns) as SimilarPeerCard[];
      }
    } catch {
      similarPeers = [];
    }
  }

  return {
    ...summary,
    lineageNote: row.lineage_note,
    ks4History,
    admissionsHistory,
    similarPeers,
    officialUpdates,
    lastSubstantiveUpdate,
    giasVerifiedAt,
  };
}

export function getSchoolsByUrns(urns: string[]): SchoolSummary[] {
  const clean = urns.map((u) => u.trim()).filter((u) => /^\d+$/.test(u)).slice(0, 4);
  if (clean.length === 0) return [];
  const db = getDb();
  const placeholders = clean.map(() => "?").join(",");
  const rows = db
    .prepare(`${BASE_SELECT} WHERE s.urn IN (${placeholders})`)
    .all(...clean) as RawJoinedRow[];
  const byUrn = new Map(rows.map((r) => [r.urn, mapRowToSummary(r)]));
  return clean.map((u) => byUrn.get(u)).filter((s): s is SchoolSummary => Boolean(s));
}

export function getRegions(): string[] {
  ensureQueryCacheFresh();
  if (cachedRegions !== null) return cachedRegions;
  const db = getDb();
  const rows = db
    .prepare("SELECT DISTINCT region FROM schools WHERE status = 'Open' ORDER BY region ASC")
    .all() as Array<{ region: string }>;
  cachedRegions = rows.map((r) => r.region);
  return cachedRegions;
}

export function getDataFreshness(): DataFreshnessItem[] {
  ensureQueryCacheFresh();
  if (cachedDataFreshness !== null) return cachedDataFreshness;
  const db = getDb();
  cachedDataFreshness = db
    .prepare(
      `SELECT source_key AS sourceKey, label, snapshot_label AS snapshotLabel,
              last_synced_at AS lastSyncedAt, source_url AS sourceUrl
       FROM data_freshness ORDER BY source_key ASC`
    )
    .all() as DataFreshnessItem[];
  return cachedDataFreshness;
}

export function getRecentEtlRuns(): EtlRunItem[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT run_id AS runId, source, release_id AS releaseId, status,
              rows_processed AS rowsProcessed, rows_changed AS rowsChanged, notes, ran_at AS ranAt
       FROM etl_runs ORDER BY run_id DESC LIMIT 12`
    )
    .all() as EtlRunItem[];
}

function avgNums(vals: Array<number | null | undefined>): number | null {
  const clean = vals.filter((v): v is number => v !== null && v !== undefined && !Number.isNaN(v));
  if (clean.length === 0) return null;
  return Math.round((clean.reduce((a, b) => a + b, 0) / clean.length) * 10) / 10;
}

function summarizeTrust(trustUid: string, trustName: string, schools: SchoolSummary[]): TrustDetail {
  const regions = Array.from(new Set(schools.map((s) => s.region))).sort();
  const totalPupils = schools.reduce((acc, s) => acc + (s.roll ?? 0), 0);
  const reserves = schools
    .map((s) => s.finance?.revenueReserveGbp)
    .filter((v): v is number => v !== null && v !== undefined);
  const totalRevenueReserveGbp =
    reserves.length > 0 ? reserves.reduce((a, b) => a + b, 0) : null;

  const avgSalaryRaw = avgNums(schools.map((s) => s.workforce?.meanTeacherSalary));
  const avgSupplyRaw = avgNums(schools.map((s) => s.finance?.supplySpendPerPupil));

  return {
    trustUid,
    trustName,
    schoolCount: schools.length,
    totalPupils,
    regions,
    avgAttainment8: avgNums(schools.map((s) => (s.ks4?.igcseCaveat ? null : s.ks4?.attainment8))),
    avgContextualDelta: avgNums(schools.map((s) => s.scores.contextualDeltaA8)),
    avgAttendancePct: avgNums(schools.map((s) => s.attendance?.overallAttendancePct)),
    avgSuspensionRate: avgNums(schools.map((s) => s.attendance?.suspensionRate)),
    avgPtr: avgNums(schools.map((s) => s.workforce?.pupilTeacherRatio)),
    avgTeacherSalary: avgSalaryRaw !== null ? Math.round(avgSalaryRaw) : null,
    avgSupplySpendPerPupil: avgSupplyRaw !== null ? Math.round(avgSupplyRaw) : null,
    totalRevenueReserveGbp,
    totalLiveVacancies: schools.reduce((acc, s) => acc + (s.workforce?.liveVacanciesCount ?? 0), 0),
    schools,
  };
}

export function getAllTrusts(): TrustSummary[] {
  ensureQueryCacheFresh();
  if (cachedTrusts !== null) return cachedTrusts;
  const db = getDb();
  const rows = db
    .prepare(
      `${BASE_SELECT} WHERE s.status = 'Open' AND s.trust_uid IS NOT NULL AND s.trust_uid != '' ORDER BY s.trust_name ASC, COALESCE(sc.p1_academic, 0) DESC`
    )
    .all() as RawJoinedRow[];

  const grouped = new Map<string, { name: string; schools: SchoolSummary[] }>();
  for (const r of rows) {
    if (!r.trust_uid || !r.trust_name) continue;
    const entry = grouped.get(r.trust_uid) ?? { name: r.trust_name, schools: [] };
    entry.schools.push(mapRowToSummary(r));
    grouped.set(r.trust_uid, entry);
  }

  const summaries: TrustSummary[] = [];
  for (const [uid, g] of grouped.entries()) {
    const detail = summarizeTrust(uid, g.name, g.schools);
    summaries.push({
      trustUid: detail.trustUid,
      trustName: detail.trustName,
      schoolCount: detail.schoolCount,
      totalPupils: detail.totalPupils,
      regions: detail.regions,
      avgAttainment8: detail.avgAttainment8,
      avgContextualDelta: detail.avgContextualDelta,
      avgAttendancePct: detail.avgAttendancePct,
      avgSuspensionRate: detail.avgSuspensionRate,
      avgPtr: detail.avgPtr,
      avgTeacherSalary: detail.avgTeacherSalary,
      avgSupplySpendPerPupil: detail.avgSupplySpendPerPupil,
      totalRevenueReserveGbp: detail.totalRevenueReserveGbp,
      totalLiveVacancies: detail.totalLiveVacancies,
    });
  }

  summaries.sort((a, b) => b.schoolCount - a.schoolCount || (b.avgAttainment8 ?? 0) - (a.avgAttainment8 ?? 0));
  cachedTrusts = summaries;
  return cachedTrusts;
}

export function getTrustByUid(uid: string): TrustDetail | null {
  const db = getDb();
  const rows = db
    .prepare(
      `${BASE_SELECT} WHERE s.status = 'Open' AND s.trust_uid = ? ORDER BY COALESCE(sc.p1_academic, 0) DESC, s.name ASC`
    )
    .all(uid) as RawJoinedRow[];
  if (rows.length === 0) return null;
  const schools = rows.map((r) => mapRowToSummary(r));
  return summarizeTrust(uid, rows[0].trust_name ?? uid, schools);
}

export function getSitemapSchoolSlugs(): Array<{ slug: string; urn: string }> {
  const db = getDb();
  return db
    .prepare("SELECT slug, urn FROM schools WHERE status = 'Open' ORDER BY urn ASC")
    .all() as Array<{ slug: string; urn: string }>;
}

export function getSitemapSchoolEntries(): SitemapSchoolEntry[] {
  ensureQueryCacheFresh();
  if (cachedSitemapSchools !== null) return cachedSitemapSchools;

  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
        s.urn,
        s.slug,
        (SELECT inspection_date FROM ofsted_records WHERE urn = s.urn ORDER BY inspection_date DESC LIMIT 1) AS ofsted_date,
        (SELECT MAX(academic_year) FROM ks4_performance WHERE urn = s.urn) AS ks4_year,
        (SELECT MAX(academic_year) FROM ks5_performance WHERE urn = s.urn) AS ks5_year,
        (SELECT MAX(entry_year) FROM admissions WHERE urn = s.urn) AS adm_year,
        (SELECT MAX(academic_year) FROM attendance_exclusions WHERE urn = s.urn) AS att_year,
        (SELECT MAX(snapshot_date) FROM parent_view WHERE urn = s.urn) AS pv_snap,
        (SELECT live_vacancies_count FROM workforce WHERE urn = s.urn ORDER BY academic_year DESC LIMIT 1) AS vacancies,
        (SELECT MAX(detected_at) FROM school_change_events WHERE urn = s.urn) AS change_at
       FROM schools s
       WHERE s.status = 'Open'
       ORDER BY s.urn ASC`
    )
    .all() as Array<{
    urn: string;
    slug: string;
    ofsted_date: string | null;
    ks4_year: string | null;
    ks5_year: string | null;
    adm_year: number | null;
    att_year: string | null;
    pv_snap: string | null;
    vacancies: number | null;
    change_at: string | null;
  }>;

  const entries: SitemapSchoolEntry[] = rows.map((r) => {
    const candidates: string[] = [];

    const ch = parseFlexibleDate(r.change_at);
    if (ch) candidates.push(ch.sortKey);

    const of = parseFlexibleDate(r.ofsted_date);
    if (of) candidates.push(of.sortKey);

    if (r.vacancies && r.vacancies > 0) {
      candidates.push("2026-11-12");
    }

    if (r.ks4_year) {
      const endY = academicYearEndYear(r.ks4_year);
      if (endY) candidates.push(r.ks4_year === "2025/26" ? `${endY}-10-18` : `${endY + 1}-02-18`);
    }

    if (r.pv_snap) {
      const pv = parseFlexibleDate(r.pv_snap);
      if (pv) candidates.push(pv.sortKey);
    }

    if (r.att_year) {
      const endY = academicYearEndYear(r.att_year);
      if (endY) candidates.push(`${endY}-07-20`);
    }

    if (r.adm_year) {
      candidates.push(`${r.adm_year}-06-15`);
    }

    if (r.ks5_year) {
      const endY = academicYearEndYear(r.ks5_year);
      if (endY) candidates.push(`${endY}-10-16`);
    }

    candidates.sort((a, b) => b.localeCompare(a));
    return {
      urn: r.urn,
      slug: r.slug,
      lastModified: candidates[0] ?? "2026-06-05",
    };
  });

  cachedSitemapSchools = entries;
  return cachedSitemapSchools;
}

export function getSiteUpdatesHubData(): SiteUpdateHubData {
  ensureQueryCacheFresh();
  if (cachedSiteUpdatesHub !== null) return cachedSiteUpdatesHub;

  const db = getDb();
  const totalSchools = getTotalOpenSchools();
  const nationalReleases = getDataFreshness();

  // Pull all Nov 2025+ Ofsted Report Cards and sort by parsed ISO inspection date descending
  const rawReportCards = db
    .prepare(
      `SELECT
        s.urn, s.slug, s.name, s.la_name AS laName, s.region,
        o.inspection_date AS inspectionDate, o.safeguarding_met AS safeguardingMet,
        o.report_url AS reportUrl
       FROM ofsted_records o
       JOIN schools s ON s.urn = o.urn
       WHERE s.status = 'Open' AND o.framework_version = 'report_card_2025'`
    )
    .all() as Array<{
    urn: string;
    slug: string;
    name: string;
    laName: string;
    region: string;
    inspectionDate: string | null;
    safeguardingMet: number | null;
    reportUrl: string | null;
  }>;

  const parsedReportCards = rawReportCards
    .map((r) => {
      const p = parseFlexibleDate(r.inspectionDate);
      return {
        urn: r.urn,
        slug: r.slug,
        name: r.name,
        laName: r.laName,
        region: r.region,
        inspectionDate: r.inspectionDate ?? "Recent",
        inspectionIso: p?.sortKey ?? "2025-11-01",
        safeguardingMet: r.safeguardingMet === null ? null : Boolean(r.safeguardingMet),
        reportUrl: r.reportUrl,
      };
    })
    .sort((a, b) => b.inspectionIso.localeCompare(a.inspectionIso) || a.name.localeCompare(b.name));

  // Active teaching vacancies summary + top 25 schools
  const vacStats = db
    .prepare(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(w.live_vacancies_count), 0) AS total
       FROM workforce w
       JOIN schools s ON s.urn = w.urn
       WHERE s.status = 'Open' AND w.live_vacancies_count > 0`
    )
    .get() as { cnt: number; total: number };

  const activeVacancySchools = db
    .prepare(
      `SELECT
        s.urn, s.slug, s.name, s.la_name AS laName, s.region,
        w.live_vacancies_count AS liveVacanciesCount,
        w.pupil_teacher_ratio AS pupilTeacherRatio,
        w.mean_teacher_salary AS meanTeacherSalary
       FROM workforce w
       JOIN schools s ON s.urn = w.urn
       WHERE s.status = 'Open' AND w.live_vacancies_count > 0
       ORDER BY w.live_vacancies_count DESC, w.mean_teacher_salary DESC, s.name ASC
       LIMIT 25`
    )
    .all() as SiteUpdateHubData["activeVacancySchools"];

  const recentChangeEvents = db
    .prepare(
      `SELECT
        e.event_id AS eventId, e.urn, s.slug, s.name AS schoolName, s.la_name AS laName,
        e.event_type AS eventType, e.summary, e.detected_at AS detectedAt
       FROM school_change_events e
       JOIN schools s ON s.urn = e.urn
       WHERE s.status = 'Open'
       ORDER BY e.detected_at DESC
       LIMIT 25`
    )
    .all() as SiteUpdateHubData["recentChangeEvents"];

  const latestSync = getLatestSyncDate().toISOString();

  cachedSiteUpdatesHub = {
    generatedAt: latestSync,
    counts: {
      totalSchools,
      reportCardCount: parsedReportCards.length,
      vacancySchoolCount: vacStats.cnt,
      totalVacancies: vacStats.total,
    },
    recentReportCards: parsedReportCards.slice(0, 30),
    activeVacancySchools,
    recentChangeEvents,
    nationalReleases,
  };
  return cachedSiteUpdatesHub;
}

export function getSitemapTrustUids(): string[] {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT DISTINCT trust_uid FROM schools WHERE status = 'Open' AND trust_uid IS NOT NULL AND trust_uid != '' ORDER BY trust_uid ASC"
    )
    .all() as Array<{ trust_uid: string }>;
  return rows.map((r) => r.trust_uid);
}

export function getLatestSyncDate(): Date {
  const db = getDb();
  const row = db
    .prepare("SELECT MAX(last_synced_at) AS latest FROM data_freshness")
    .get() as { latest: string | null } | undefined;
  if (row?.latest) {
    const parsed = new Date(row.latest);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  return new Date();
}

