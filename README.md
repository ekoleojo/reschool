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
  - `/` — Search (FTS5 + UK postcode radius), interactive **MapLibre GL + OpenFreeMap** UK street map (£0 tiles + offline SVG fallback), Parent/Teacher Mode, 5 ranking presets, live client-side sliders, pagination, and Score Audit drawer.
  - `/school/[slug]` — Full state & partial independent profiles, 5-year Attainment 8 chart with academisation lineage marker, Ofsted Report Card / Legacy / ISI inspection cards, Admissions, Workforce/Finance signals, MAT link, Shortlist Save, and clickable similar peers.
  - `/trusts` & `/trust/[uid]` — Multi-Academy Trust (MAT) Intelligence directory and trust-wide report cards rolling up Attainment 8, attendance, teacher pay, supply spend, and combined reserves across member schools.
  - `/compare?urns=...` — Side-by-side comparison matrix (up to 4 schools vs England state average) with FTS5 autocomplete picker, shareable URLs, and print/PDF support.
  - `/shortlist` — Saved school shortlist with status tracking, visit/interview dates, free-text notes, persona-aware checklists, and print briefing packs.
  - `/methodology` — Ranking formulas, UK education safeguards, and live SQLite `data_freshness` + `etl_runs` audit tables.
  - `/privacy`, `/terms`, `/sitemap.xml`, `/robots.txt` — UK GDPR & Google OAuth Consent Screen legal pages, dynamic SQLite-backed XML sitemap, and search engine crawl rules.

## Local Quick Start

```bash
# 1. Build & score the starter SQLite database
python3 etl/run_pipeline.py --mode seed

# 2. Run the Next.js web app locally
cd web
npm install
npm run dev
```

## Loading Real UK Government Data (All ~5,000 England Secondary Schools)

You can auto-download the latest daily DfE **GIAS** register + URN lineage links directly via `--fetch-gias`, and pass any additional downloaded DfE / Ofsted / ONS extracts:

```bash
python3 etl/run_pipeline.py --mode csv --fetch-gias \
  --ks4-csv ./raw/ks4_institution_2025_26.csv \
  --ks5-csv ./raw/ks5_institution_2025_26.csv \
  --destinations-ks4-csv ./raw/dest_ks4_2024_25.csv \
  --destinations-ks5-csv ./raw/dest_ks5_2024_25.csv \
  --admissions-csv ./raw/admissions_2026.csv \
  --absence-csv ./raw/absence_2024_25.csv \
  --exclusions-csv ./raw/exclusions_2024_25.csv \
  --demographics-csv ./raw/spc_2025_26.csv \
  --ofsted-csv ./raw/ofsted_mi_latest.csv \
  --parent-view-csv ./raw/parent_view.csv \
  --workforce-csv ./raw/workforce_2025.csv \
  --finance-csv ./raw/fbit_cfr_2024_25.csv \
  --onspd-csv ./raw/ONSPD_england.csv \
  --emit-changed ./data/changed_urns.json
```

All ingestors verify SHA-256 hashes (skipping unchanged files), merge non-destructively, validate schemas before committing, recompute all 6 ranking pillars + statistically similar peers, and emit `changed_urns.json` for targeted CDN cache invalidation.

## Google Email Sign-In (Direct Google OAuth 2.0 — No Firebase)

Browsing, searching, ranking, and comparing work with zero login. To enable **Sign in with Google** and cross-device `/shortlist` sync:

1. In Google Cloud Console → **APIs & Services → Credentials**, create an **OAuth 2.0 Client ID (Web application)**.
2. Add Authorised Redirect URIs:
   - `http://localhost:3000/api/auth/google/callback` (local dev)
   - `https://your-domain.co.uk/api/auth/google/callback` (production)
3. Copy `web/.env.example` → `web/.env.local` and set `AUTH_SECRET`, `GOOGLE_CLIENT_ID`, and `GOOGLE_CLIENT_SECRET` (and optionally `USER_DATA_GCS_BUCKET` on Cloud Run for £0.01/mo GCS shortlist sync).

## Deploying to Google Cloud Run (~£0 Tier 1)

See [`deploy/LAUNCH_CHECKLIST.md`](deploy/LAUNCH_CHECKLIST.md) for the complete production launch runbook (GCP APIs, £1/£5/£15 billing alerts, `europe-west1` GCS shortlist bucket IAM, OAuth Consent Screen setup, and Cloudflare Free CDN Cache Rules).

```bash
chmod +x deploy/cloudrun-deploy.sh
PROJECT_ID=your-gcp-project-id \
AUTH_SECRET="$(openssl rand -base64 32)" \
GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com" \
GOOGLE_CLIENT_SECRET="your-client-secret" \
APP_URL="https://your-domain.co.uk" \
./deploy/cloudrun-deploy.sh
```

Put **Cloudflare Free CDN** in front of your custom domain with edge caching on `/school/*` and `/api/schools*` (while `/api/auth/*` and `/api/user/*` automatically send `Cache-Control: no-store, private`).
