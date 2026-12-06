export type Sector = "state" | "independent";
export type Persona = "parent" | "student" | "teacher";

export interface WeightConfig {
  p1: number; // Academic (KS4)
  p2: number; // 6th Form & Destinations
  p3: number; // Attendance & Behaviour
  p4: number; // Inclusion & Equity
  p5: number; // Parent View
  p6: number; // Workforce & Finance
}

export type PresetKey =
  | "parent_balanced"
  | "academic_6th"
  | "inclusion_send"
  | "teacher_health"
  | "independent_alevel"
  | "custom";

export interface OfstedArea {
  label: string;
  level: string;
  score?: number;
}

export interface OfstedSummary {
  inspectionNumber: string;
  inspectionDate: string;
  inspectorate: "Ofsted" | "ISI";
  frameworkVersion: "report_card_2025" | "legacy_eif" | "isi_2023";
  legacyOverallGrade: string | null;
  reportCardAreas: OfstedArea[] | null;
  legacySubJudgements: string[] | null;
  isiSummary: string | null;
  safeguardingMet: boolean;
  reportUrl: string;
}

export interface SchoolSummary {
  urn: string;
  laestab: string | null;
  name: string;
  slug: string;
  status: string;
  phase: string;
  sector: Sector;
  schoolType: string;
  admissionsPolicy: string;
  gender: string;
  ageLow: number;
  ageHigh: number;
  hasSixthForm: boolean;
  trustUid: string | null;
  trustName: string | null;
  headteacher: string | null;
  capacity: number | null;
  roll: number | null;
  websiteUrl: string | null;
  town: string | null;
  laName: string;
  region: string;
  postcode: string;
  lat: number | null;
  lng: number | null;
  distanceMiles: number | null;
  inspectorate: "Ofsted" | "ISI";
  predecessorUrn: string | null;
  predecessorDate: string | null;
  ofsted: OfstedSummary | null;
  ks4: {
    academicYear: string;
    releaseStage: string;
    cohortSize: number | null;
    attainment8: number | null;
    progress8Latest: number | null; // 2023/24 historical during 2025/26 pause
    progress8Year: string | null;
    engMaths5Plus: number | null;
    engMaths4Plus: number | null;
    ebaccEntryPct: number | null;
    ebaccAps: number | null;
    disadvA8: number | null;
    nonDisadvA8: number | null;
    senA8: number | null;
    igcseCaveat: boolean;
  } | null;
  ks5: {
    academicYear: string;
    cohortSize: number | null;
    alevelAps: number | null;
    alevelAvgGrade: string | null;
    aabFacilitatingPct: number | null;
    academicVa: number | null;
  } | null;
  destinations: {
    ks4SustainedPct: number | null;
    hePct: number | null;
    russellGroupPct: number | null;
    oxbridgePct: number | null;
  } | null;
  admissions: {
    entryYear: number;
    pan: number | null;
    firstPrefApps: number | null;
    totalApps: number | null;
    offersMade: number | null;
    firstPrefOfferPct: number | null;
    oversubscriptionRatio: number | null;
    appealsLodged: number | null;
    appealsSuccessful: number | null;
  } | null;
  attendance: {
    academicYear: string;
    overallAttendancePct: number | null;
    persistentAbsencePct: number | null;
    suspensionRate: number | null;
    permanentExclusionRate: number | null;
  } | null;
  demographics: {
    fsm6Pct: number | null;
    ealPct: number | null;
    senSupportPct: number | null;
    ehcpPct: number | null;
    idaciScore: number | null;
  } | null;
  parentView: {
    snapshotDate: string;
    responses: number;
    recommendPct: number | null;
    happySafePct: number | null;
    bullyingHandledPct: number | null;
    sendSupportPct: number | null;
    behaviourGoodPct: number | null;
    communicationPct: number | null;
    concernsHandledPct: number | null;
    learningSupportPct: number | null;
  } | null;
  workforce: {
    pupilTeacherRatio: number | null;
    meanTeacherSalary: number | null;
    regionalPayBand: string | null;
    qtsPct: number | null;
    avgSickDays: number | null;
    turnoverPct: number | null;
    liveVacanciesCount: number;
  } | null;
  finance: {
    incomePerPupil: number | null;
    expenditurePerPupil: number | null;
    teachingSpendPct: number | null;
    supplySpendPerPupil: number | null;
    inYearBalanceGbp: number | null;
    revenueReserveGbp: number | null;
  } | null;
  scores: {
    p1: number | null;
    p2: number | null;
    p3: number | null;
    p4: number | null;
    p5: number | null;
    p6: number | null;
    contextualDeltaA8: number | null;
    similarPeerMedianA8: number | null;
    peerSummary: string | null;
  };
}

export interface Ks4HistoryPoint {
  academicYear: string;
  attainment8: number | null;
  progress8: number | null;
  engMaths5Plus: number | null;
}

export interface AdmissionsHistoryPoint {
  entryYear: number;
  pan: number | null;
  firstPrefApps: number | null;
  totalApps: number | null;
  offersMade: number | null;
  firstPrefOfferPct: number | null;
  oversubscriptionRatio: number | null;
}

export interface SimilarPeerCard {
  urn: string;
  slug: string;
  name: string;
  laName: string;
  attainment8: number | null;
  fsm6Pct: number | null;
  contextualDeltaA8: number | null;
}

export type OfficialUpdateCategory =
  | "inspection"
  | "exams"
  | "admissions"
  | "attendance"
  | "workforce"
  | "parent_view"
  | "register";

export interface OfficialUpdateEvent {
  id: string;
  dateLabel: string;
  sortKey: string;
  category: OfficialUpdateCategory;
  categoryLabel: string;
  title: string;
  detail: string;
  sourceLabel: string;
  sourceUrl: string | null;
}

export interface SchoolProfile extends SchoolSummary {
  lineageNote: string | null;
  ks4History: Ks4HistoryPoint[];
  admissionsHistory: AdmissionsHistoryPoint[];
  similarPeers: SimilarPeerCard[];
  officialUpdates: OfficialUpdateEvent[];
  lastSubstantiveUpdate: string;
  giasVerifiedAt: string;
}

export interface SitemapSchoolEntry {
  slug: string;
  urn: string;
  lastModified: string;
}

export interface SiteUpdateHubData {
  generatedAt: string;
  counts: {
    totalSchools: number;
    reportCardCount: number;
    vacancySchoolCount: number;
    totalVacancies: number;
  };
  recentReportCards: Array<{
    urn: string;
    slug: string;
    name: string;
    laName: string;
    region: string;
    inspectionDate: string;
    inspectionIso: string;
    safeguardingMet: boolean | null;
    reportUrl: string | null;
  }>;
  activeVacancySchools: Array<{
    urn: string;
    slug: string;
    name: string;
    laName: string;
    region: string;
    liveVacanciesCount: number;
    pupilTeacherRatio: number | null;
    meanTeacherSalary: number | null;
  }>;
  recentChangeEvents: Array<{
    eventId: number;
    urn: string;
    slug: string;
    schoolName: string;
    laName: string;
    eventType: string;
    summary: string;
    detectedAt: string;
  }>;
  nationalReleases: DataFreshnessItem[];
}

export interface DataFreshnessItem {
  sourceKey: string;
  label: string;
  snapshotLabel: string;
  lastSyncedAt: string;
  sourceUrl: string | null;
}

export interface EtlRunItem {
  runId: number;
  source: string;
  releaseId: string | null;
  status: string;
  rowsProcessed: number;
  rowsChanged: number;
  notes: string | null;
  ranAt: string;
}

export interface TrustSummary {
  trustUid: string;
  trustName: string;
  schoolCount: number;
  totalPupils: number;
  regions: string[];
  avgAttainment8: number | null;
  avgContextualDelta: number | null;
  avgAttendancePct: number | null;
  avgSuspensionRate: number | null;
  avgPtr: number | null;
  avgTeacherSalary: number | null;
  avgSupplySpendPerPupil: number | null;
  totalRevenueReserveGbp: number | null;
  totalLiveVacancies: number;
}

export interface TrustDetail extends TrustSummary {
  schools: SchoolSummary[];
}
