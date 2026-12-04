# SchoolLens England

A URN-driven secondary school review, comparison, and ranking web app for **England** (state-funded and independent partial profiles), designed for **parents** (before admission) and **teachers** (before recruitment), optimised for **~£0/month Google Cloud Run** hosting.

## Architecture

- **`db/schema.sql`** — SQLite schema with **FTS5** full-text search, **R-Tree** spatial index (UK postcode radius search), URN academisation lineage (`school_lineage`), and staged ETL audit logs (`etl_runs`, `school_change_events`, `data_freshness`).
- **`etl/`** — Pure-Python ETL & offline scoring engine:
  - `ingest_gias.py` — Official DfE GIAS daily CSV + predecessor/successor URN lineage ingestor with OSGB36 → WGS84 conversion and schema-drift validation gates.
  - `ingest_ees_ofsted.py` — DfE Explore Education Statistics KS4 (provisional → revised upserts + independent IGCSE distortion detector) and Ofsted Monthly MI (both Legacy EIF and Nov 2025+ multi-area Report Cards).
  - `compute_scores.py` — Empirical percentile ranking across 6 pillars, Empirical Bayes small-cohort shrinkage (`k₀ = 30`), and `k = 20` statistically similar peer matching.
  - `seed_england_dataset.py` — Seeds 37 diverse England secondary schools across 7 regions for immediate local development.
- **`web/`** — Next.js App Router (TypeScript + Vanilla CSS + `better-sqlite3` read-only mode):
  - `/` — Search (FTS5 + UK postcode radius), Geo Plot Map, Parent/Teacher Mode, 5 ranking presets, live client-side sliders, and Score Audit drawer.
  - `/school/[slug]` — Full state & partial independent profiles, 5-year Attainment 8 chart with academisation lineage marker, Ofsted Report Card / Legacy / ISI inspection cards, Admissions, Workforce/Finance signals, and clickable similar peers.
  - `/compare?urns=...` — Side-by-side comparison matrix (up to 4 schools vs England state average) with shareable URLs and print/PDF support.
  - `/methodology` — Ranking formulas, UK education safeguards, and live SQLite `data_freshness` + `etl_runs` audit tables.

## Local Quick Start

```bash
# 1. Build & score the starter SQLite database
python3 etl/run_pipeline.py --mode seed

# 2. Run the Next.js web app locally
cd web
npm install
npm run dev
```

## Loading Real UK Government CSV Extracts

Download official CSVs from [GIAS](https://get-information-schools.service.gov.uk/), [DfE Explore Education Statistics](https://explore-education-statistics.service.gov.uk/data-catalogue), and [Ofsted Monthly MI](https://www.gov.uk/government/statistical-data-sets/monthly-management-information-ofsteds-school-inspections-outcomes), then run:

```bash
python3 etl/run_pipeline.py --mode csv \
  --gias-csv ./raw/edubasealldata.csv \
  --links-csv ./raw/links_edubasealldata.csv \
  --ks4-csv ./raw/ks4_institution_2025_26.csv \
  --ofsted-csv ./raw/ofsted_mi_latest.csv \
  --emit-changed ./data/changed_urns.json
```

## Deploying to Google Cloud Run (~£0 Tier 1)

```bash
chmod +x deploy/cloudrun-deploy.sh
PROJECT_ID=your-gcp-project-id ./deploy/cloudrun-deploy.sh
```

Put **Cloudflare Free CDN** in front of your custom domain with edge caching on `/school/*` and `/api/*` so origin Cloud Run egress stays within the Always Free allowance.
