-- SchoolLens England — Read-Only SQLite Schema (FTS5 + R-Tree)
-- Designed for ~£0 Google Cloud Run deployment with full staged ETL & update auditing.

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- =============================================================================
-- 1. CORE SCHOOL REGISTER (GIAS URN SPINE) & LINEAGE
-- =============================================================================
CREATE TABLE IF NOT EXISTS schools (
    urn                 TEXT PRIMARY KEY,
    laestab             TEXT,
    ukprn               TEXT,
    name                TEXT NOT NULL,
    slug                TEXT NOT NULL UNIQUE,
    status              TEXT NOT NULL DEFAULT 'Open',       -- Open | Closed | Proposed to open
    phase               TEXT NOT NULL DEFAULT 'Secondary',  -- Secondary | All-through | 16 plus
    sector              TEXT NOT NULL DEFAULT 'state',      -- state | independent
    school_type         TEXT NOT NULL,
    admissions_policy   TEXT NOT NULL DEFAULT 'Non-selective',
    gender              TEXT NOT NULL DEFAULT 'Mixed',
    age_low             INTEGER NOT NULL DEFAULT 11,
    age_high            INTEGER NOT NULL DEFAULT 16,
    has_sixth_form      INTEGER NOT NULL DEFAULT 0,
    religious_character TEXT,
    trust_uid           TEXT,
    trust_name          TEXT,
    headteacher         TEXT,
    capacity            INTEGER,
    roll                INTEGER,
    website_url         TEXT,
    phone               TEXT,
    address             TEXT,
    town                TEXT,
    la_code             TEXT,
    la_name             TEXT NOT NULL,
    region              TEXT NOT NULL,
    postcode            TEXT NOT NULL,
    lat                 REAL,
    lng                 REAL,
    inspectorate        TEXT NOT NULL DEFAULT 'Ofsted',     -- Ofsted | ISI
    open_date           TEXT,
    close_date          TEXT,
    updated_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_schools_sector ON schools(sector, status);
CREATE INDEX IF NOT EXISTS idx_schools_la ON schools(la_name);
CREATE INDEX IF NOT EXISTS idx_schools_region ON schools(region);
CREATE INDEX IF NOT EXISTS idx_schools_trust ON schools(trust_uid);

-- Full-text fuzzy search index (instant <5ms lookup by name, URN, LA, postcode, trust)
CREATE VIRTUAL TABLE IF NOT EXISTS schools_fts USING fts5(
    urn,
    name,
    la_name,
    town,
    postcode,
    trust_name,
    tokenize = 'unicode61 remove_diacritics 2'
);

-- Spatial bounding-box index for instant radius search around UK postcodes
CREATE VIRTUAL TABLE IF NOT EXISTS schools_rtree USING rtree(
    urn_int,
    min_lat, max_lat,
    min_lng, max_lng
);

-- Predecessor / Successor URN links (handles academy conversions seamlessly)
CREATE TABLE IF NOT EXISTS school_lineage (
    urn                 TEXT NOT NULL,
    predecessor_urn     TEXT NOT NULL,
    link_type           TEXT NOT NULL,                      -- Predecessor | Successor | Merged
    link_date           TEXT,
    note                TEXT,
    PRIMARY KEY (urn, predecessor_urn)
);

-- =============================================================================
-- 2. ACADEMIC PERFORMANCE & DESTINATIONS (DfE EES)
-- =============================================================================
CREATE TABLE IF NOT EXISTS ks4_performance (
    urn                 TEXT NOT NULL,
    academic_year       TEXT NOT NULL,                      -- e.g. '2025/26'
    release_stage       TEXT NOT NULL DEFAULT 'provisional',-- provisional | revised
    cohort_size         INTEGER,
    attainment_8        REAL,
    progress_8          REAL,                               -- NULL for 2024/25 & 2025/26 national pause
    progress_8_ci_low   REAL,
    progress_8_ci_high  REAL,
    eng_maths_5_plus    REAL,
    eng_maths_4_plus    REAL,
    ebacc_entry_pct     REAL,
    ebacc_aps           REAL,
    disadv_a8           REAL,
    non_disadv_a8       REAL,
    sen_a8              REAL,
    igcse_caveat        INTEGER NOT NULL DEFAULT 0,         -- 1 if independent school IGCSE distortion detected
    PRIMARY KEY (urn, academic_year)
);

CREATE TABLE IF NOT EXISTS ks5_performance (
    urn                 TEXT NOT NULL,
    academic_year       TEXT NOT NULL,
    cohort_size         INTEGER,
    alevel_aps          REAL,
    alevel_avg_grade    TEXT,
    aab_facilitating_pct REAL,
    academic_va         REAL,
    applied_general_aps REAL,
    PRIMARY KEY (urn, academic_year)
);

CREATE TABLE IF NOT EXISTS destinations (
    urn                     TEXT NOT NULL,
    academic_year           TEXT NOT NULL,
    stage                   TEXT NOT NULL,                  -- ks4 | ks5
    sustained_overall_pct   REAL,
    education_pct           REAL,
    apprenticeship_pct      REAL,
    employment_pct          REAL,
    he_pct                  REAL,
    russell_group_pct       REAL,
    oxbridge_pct            REAL,
    PRIMARY KEY (urn, academic_year, stage)
);

-- =============================================================================
-- 3. ADMISSIONS, ATTENDANCE, EXCLUSIONS & DEMOGRAPHICS
-- =============================================================================
CREATE TABLE IF NOT EXISTS admissions (
    urn                     TEXT NOT NULL,
    entry_year              INTEGER NOT NULL,               -- e.g. 2026
    pan                     INTEGER,
    first_pref_apps         INTEGER,
    total_apps              INTEGER,
    offers_made             INTEGER,
    first_pref_offer_pct    REAL,
    oversubscription_ratio  REAL,
    appeals_lodged          INTEGER,
    appeals_successful      INTEGER,
    PRIMARY KEY (urn, entry_year)
);

CREATE TABLE IF NOT EXISTS attendance_exclusions (
    urn                         TEXT NOT NULL,
    academic_year               TEXT NOT NULL,
    overall_attendance_pct      REAL,
    overall_absence_pct         REAL,
    unauthorised_absence_pct    REAL,
    persistent_absence_pct      REAL,
    severe_absence_pct          REAL,
    suspension_rate             REAL,
    permanent_exclusion_rate    REAL,
    PRIMARY KEY (urn, academic_year)
);

CREATE TABLE IF NOT EXISTS demographics (
    urn             TEXT NOT NULL,
    academic_year   TEXT NOT NULL,
    fsm6_pct        REAL,
    eal_pct         REAL,
    sen_support_pct REAL,
    ehcp_pct        REAL,
    idaci_score     REAL,
    PRIMARY KEY (urn, academic_year)
);

-- =============================================================================
-- 4. OFSTED / ISI INSPECTIONS & PARENT VIEW
-- =============================================================================
CREATE TABLE IF NOT EXISTS ofsted_records (
    urn                     TEXT NOT NULL,
    inspection_number       TEXT NOT NULL,
    inspection_date         TEXT NOT NULL,
    inspectorate            TEXT NOT NULL DEFAULT 'Ofsted', -- Ofsted | ISI
    framework_version       TEXT NOT NULL,                  -- report_card_2025 | legacy_eif | isi_2023
    legacy_overall_grade    TEXT,                           -- Outstanding | Good | Requires Improvement | Inadequate
    report_card_json        TEXT,                           -- JSON array of area assessments or ISI summary
    safeguarding_met        INTEGER NOT NULL DEFAULT 1,
    report_url              TEXT,
    is_latest               INTEGER NOT NULL DEFAULT 1,
    PRIMARY KEY (urn, inspection_number)
);

CREATE INDEX IF NOT EXISTS idx_ofsted_latest ON ofsted_records(urn, is_latest);

CREATE TABLE IF NOT EXISTS parent_view (
    urn                     TEXT NOT NULL,
    snapshot_date           TEXT NOT NULL,
    responses               INTEGER NOT NULL,
    recommend_pct           REAL,
    happy_safe_pct          REAL,
    bullying_handled_pct    REAL,
    send_support_pct        REAL,
    behaviour_good_pct      REAL,
    communication_pct       REAL,
    concerns_handled_pct    REAL,
    learning_support_pct    REAL,
    PRIMARY KEY (urn, snapshot_date)
);

-- =============================================================================
-- 5. TEACHER WORKFORCE & SCHOOL FINANCE (FBIT)
-- =============================================================================
CREATE TABLE IF NOT EXISTS workforce (
    urn                     TEXT NOT NULL,
    academic_year           TEXT NOT NULL,
    pupil_teacher_ratio     REAL,
    teacher_fte             REAL,
    ta_fte                  REAL,
    mean_teacher_salary     INTEGER,
    regional_pay_band       TEXT,
    qts_pct                 REAL,
    avg_sick_days           REAL,
    turnover_pct            REAL,
    live_vacancies_count    INTEGER DEFAULT 0,
    PRIMARY KEY (urn, academic_year)
);

CREATE TABLE IF NOT EXISTS finance (
    urn                     TEXT NOT NULL,
    financial_year          TEXT NOT NULL,
    income_per_pupil        INTEGER,
    expenditure_per_pupil   INTEGER,
    teaching_spend_pct      REAL,
    supply_spend_per_pupil  INTEGER,
    in_year_balance_gbp     INTEGER,
    revenue_reserve_gbp     INTEGER,
    PRIMARY KEY (urn, financial_year)
);

-- =============================================================================
-- 6. PRECOMPUTED RANKING PILLARS & CONTEXTUAL PEERS
-- =============================================================================
CREATE TABLE IF NOT EXISTS school_scores (
    urn                     TEXT PRIMARY KEY,
    computed_at             TEXT NOT NULL,
    p1_academic             REAL,       -- 0-100 empirical percentile (with small-cohort shrinkage)
    p2_sixthform_dest       REAL,
    p3_attendance_behav     REAL,
    p4_inclusion            REAL,
    p5_parent_view          REAL,
    p6_workforce_finance    REAL,
    contextual_delta_a8     REAL,       -- school A8 minus median of k=20 similar peers
    similar_peer_median_a8  REAL,
    similar_peers_json      TEXT,       -- JSON array of matched peer URNs
    peer_summary            TEXT
);

-- =============================================================================
-- 7. UK POSTCODE LOOKUP (ONS POSTCODE DIRECTORY SUBSET)
-- =============================================================================
CREATE TABLE IF NOT EXISTS postcodes (
    postcode_norm   TEXT PRIMARY KEY,   -- uppercase no spaces, e.g. 'CR05PL' or outcode 'CR0'
    postcode        TEXT NOT NULL,
    lat             REAL NOT NULL,
    lng             REAL NOT NULL,
    la_name         TEXT
);

-- =============================================================================
-- 8. ETL AUDIT, CHANGE DETECTION & FRESHNESS METADATA
-- =============================================================================
CREATE TABLE IF NOT EXISTS etl_runs (
    run_id          INTEGER PRIMARY KEY AUTOINCREMENT,
    source          TEXT NOT NULL,      -- gias | ks4_ees | ofsted_mi | fbit | seed
    release_id      TEXT,
    file_sha256     TEXT,
    status          TEXT NOT NULL,      -- success | no_change | validation_failed | error
    rows_processed  INTEGER DEFAULT 0,
    rows_changed    INTEGER DEFAULT 0,
    notes           TEXT,
    ran_at          TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS school_change_events (
    event_id        INTEGER PRIMARY KEY AUTOINCREMENT,
    urn             TEXT NOT NULL,
    event_type      TEXT NOT NULL,      -- new_ofsted | ks4_revised | academised | headteacher_change
    summary         TEXT NOT NULL,
    detected_at     TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_change_events_urn ON school_change_events(urn, detected_at);

CREATE TABLE IF NOT EXISTS data_freshness (
    source_key      TEXT PRIMARY KEY,
    label           TEXT NOT NULL,
    snapshot_label  TEXT NOT NULL,      -- e.g. 'KS4 2025/26 Provisional'
    last_synced_at  TEXT NOT NULL,
    source_url      TEXT
);
