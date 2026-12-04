# SchoolLens England — Production Launch Checklist (~£0/Month Stack)

This runbook takes **SchoolLens England** from its local SQLite preview to a live custom-domain deployment on **Google Cloud Run (`europe-west1`) + Cloudflare Free CDN + Direct Google OAuth 2.0 (zero Firebase)**.

---

## 1. Populate the Full England Dataset (~5,000 Secondary Schools)

Download the latest official UK Government open CSVs (all OGL v3.0) into `data/raw/`:

| Dataset | Official Portal | CLI Flag |
|---|---|---|
| **GIAS Daily Establishments + Links** | Automatic via `--fetch-gias` (or [Get Information about Schools](https://get-information-schools.service.gov.uk/Downloads)) | `--fetch-gias` (or `--gias-csv` / `--links-csv`) |
| **KS4 Performance (GCSE / Attainment 8)** | [DfE Explore Education Statistics](https://explore-education-statistics.service.gov.uk/) | `--ks4-csv data/raw/ks4.csv` |
| **16–18 A-Level / KS5 Performance** | DfE EES (A level and other 16 to 18 results) | `--ks5-csv data/raw/ks5.csv` |
| **KS4 & KS5 Destinations** | DfE EES (KS4 & 16–18 destination measures) | `--destinations-ks4-csv ... --destinations-ks5-csv ...` |
| **Secondary Admissions** | DfE EES (Secondary and primary school applications and offers) | `--admissions-csv data/raw/admissions.csv` |
| **Pupil Absence & Suspensions** | DfE EES (Pupil absence / Suspensions and permanent exclusions) | `--absence-csv ... --exclusions-csv ...` |
| **Pupil Demographics (FSM6 / EAL / SEN)** | DfE EES (Schools, pupils and their characteristics) | `--demographics-csv data/raw/demographics.csv` |
| **Ofsted Monthly MI + Parent View** | [GOV.UK Ofsted MI](https://www.gov.uk/government/statistical-data-sets/monthly-management-information-ofsteds-school-inspections-outcomes) & [Parent View MI](https://www.gov.uk/government/statistical-data-sets/ofsted-parent-view-management-information) | `--ofsted-csv ... --parent-view-csv ...` |
| **School Workforce Census** | DfE EES (School workforce in England) | `--workforce-csv data/raw/workforce.csv` |
| **FBIT Financial Data (CFR / AAR)** | [Financial Benchmarking & Insights Tool](https://financial-benchmarking-and-insights-tool.education.gov.uk/) | `--finance-csv data/raw/finance.csv` |
| **ONS Postcode Directory (ONSPD)** | [ONS Open Geography Portal](https://geoportal.statistics.gov.uk/) | `--onspd-csv data/raw/ONSPD_UK.csv` |

Build and score `data/schools.sqlite`:

```bash
python3 etl/run_pipeline.py \
  --mode csv \
  --fetch-gias \
  --ks4-csv data/raw/ks4.csv \
  --ks5-csv data/raw/ks5.csv \
  --destinations-ks4-csv data/raw/dest_ks4.csv \
  --destinations-ks5-csv data/raw/dest_ks5.csv \
  --admissions-csv data/raw/admissions.csv \
  --absence-csv data/raw/absence.csv \
  --exclusions-csv data/raw/exclusions.csv \
  --demographics-csv data/raw/demographics.csv \
  --ofsted-csv data/raw/ofsted_mi.csv \
  --parent-view-csv data/raw/parent_view.csv \
  --workforce-csv data/raw/workforce.csv \
  --finance-csv data/raw/finance.csv \
  --onspd-csv data/raw/ONSPD_UK.csv \
  --emit-changed data/changed_urns.json
```

Verify the compiled SQLite database before building the container:

```bash
sqlite3 data/schools.sqlite "SELECT sector, COUNT(*) FROM schools WHERE status='Open' GROUP BY sector;"
sqlite3 data/schools.sqlite "SELECT COUNT(*) FROM postcodes;"
```

---

## 2. Google Cloud Project & Free-Tier Guardrails

Always deploy to **`europe-west1` (Belgium)** — it is Google Cloud Run **Tier 1 Always Free** (2M requests/mo, 180k vCPU-s, 360k GiB-s) with ~12ms UK latency, whereas `europe-west2` (London) is Tier 2.

```bash
export PROJECT_ID="schoollens-england-prod"   # replace with your globally unique GCP project ID
export REGION="europe-west1"

gcloud config set project "${PROJECT_ID}"

# Enable required APIs
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  artifactregistry.googleapis.com \
  storage.googleapis.com
```

**Billing Safety Alerts (Recommended):**
1. Open **Google Cloud Console → Billing → Budgets & alerts**.
2. Create a monthly budget with threshold alerts at **£1**, **£5**, and **£15** sent to your email.

---

## 3. Create the Private GCS Bucket for Cross-Device Shortlist Sync

Signed-in users' shortlists are stored as tiny JSON files (`shortlists/<google_sub>.json`) in Cloud Storage (~£0.00/month under normal usage):

```bash
export USER_DATA_GCS_BUCKET="${PROJECT_ID}-user-shortlists"

gcloud storage buckets create "gs://${USER_DATA_GCS_BUCKET}" \
  --location="${REGION}" \
  --uniform-bucket-level-access \
  --public-access-prevention

# Grant the default Compute / Cloud Run service account object read/write on this bucket only
PROJECT_NUMBER=$(gcloud projects describe "${PROJECT_ID}" --format='value(projectNumber)')
CLOUD_RUN_SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"

gcloud storage buckets add-iam-policy-binding "gs://${USER_DATA_GCS_BUCKET}" \
  --member="serviceAccount:${CLOUD_RUN_SA}" \
  --role="roles/storage.objectUser"
```

---

## 4. Configure Google OAuth 2.0 Consent Screen & Web Client (Zero Firebase)

1. Go to **Google Cloud Console → APIs & Services → OAuth consent screen**:
   - **User Type:** External
   - **App name:** `SchoolLens England`
   - **Application home page:** `https://your-domain.co.uk`
   - **Privacy Policy link:** `https://your-domain.co.uk/privacy` *(live route included)*
   - **Terms of Service link:** `https://your-domain.co.uk/terms` *(live route included)*
   - **Scopes:** `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile` *(non-sensitive — no security audit required)*
   - Publish status to **In production** once verified so any Gmail / Google Workspace school email can sign in.
2. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - **Application type:** Web application
   - **Authorised JavaScript origins:** `https://your-domain.co.uk`
   - **Authorised redirect URIs:**
     - `https://your-domain.co.uk/api/auth/google/callback`
     - `http://localhost:3000/api/auth/google/callback` *(for local testing)*
3. Generate a strong session signing secret:
   ```bash
   export AUTH_SECRET="$(openssl rand -base64 32)"
   export GOOGLE_CLIENT_ID="your-client-id.apps.googleusercontent.com"
   export GOOGLE_CLIENT_SECRET="GOCSPX-your-client-secret"
   export APP_URL="https://your-domain.co.uk"
   ```

---

## 5. Deploy to Google Cloud Run

Run the included one-command deployment script (which also configures Artifact Registry cleanup to keep only the latest 2 images under the 0.5 GB Always Free limit):

```bash
PROJECT_ID="${PROJECT_ID}" \
AUTH_SECRET="${AUTH_SECRET}" \
GOOGLE_CLIENT_ID="${GOOGLE_CLIENT_ID}" \
GOOGLE_CLIENT_SECRET="${GOOGLE_CLIENT_SECRET}" \
APP_URL="${APP_URL}" \
USER_DATA_GCS_BUCKET="${USER_DATA_GCS_BUCKET}" \
./deploy/cloudrun-deploy.sh
```

> **Production hardening tip:** Once verified, store `AUTH_SECRET` and `GOOGLE_CLIENT_SECRET` in Google Secret Manager and mount them via `--update-secrets` instead of plain env vars.

---

## 6. Put Cloudflare Free CDN in Front (Zero GCP Egress Fees)

Google Cloud Run charges $0.12/GB egress after 1 GB/month. Putting Cloudflare Free in front absorbs ~95% of public school profile traffic at £0/month:

1. Point your domain's DNS to Cloudflare and map your Cloud Run custom domain (or proxy via Cloudflare CNAME/Worker to the Cloud Run `*.run.app` origin with SSL mode **Full (strict)**).
2. Add **two Cache Rules** in **Cloudflare Dashboard → Caching → Cache Rules** (order matters — Bypass rule first):

| Priority | Rule Name | Match Expression (URI Path) | Cache Action |
|---|---|---|---|
| **1 (Highest)** | `Bypass Auth & User Sync` | `(starts_with(http.request.uri.path, "/api/auth")) or (starts_with(http.request.uri.path, "/api/user")) or (http.request.uri.path eq "/signin") or (http.request.uri.path eq "/shortlist")` | **Bypass cache** |
| **2** | `Cache Public School Pages & Read APIs` | `(starts_with(http.request.uri.path, "/school/")) or (starts_with(http.request.uri.path, "/trust")) or (http.request.uri.path in {"/" "/methodology" "/privacy" "/terms" "/sitemap.xml" "/robots.txt"}) or (starts_with(http.request.uri.path, "/api/schools")) or (starts_with(http.request.uri.path, "/api/trusts"))` | **Eligible for cache**, Edge TTL `24 hours`, Browser TTL `1 hour` |

---

## 7. Push to GitHub & Enable Automated ETL Refresh

When you are ready to connect your GitHub repository:

```bash
git remote add origin https://github.com/<your-username>/schoollens-england.git
git push -u origin main
```

To enable scheduled GIAS & dataset refreshes in [`.github/workflows/etl-refresh.yml`](../.github/workflows/etl-refresh.yml), add repository secrets (`GCP_PROJECT_ID`, `GCP_SA_KEY`, and optionally `CLOUDFLARE_ZONE_ID` / `CLOUDFLARE_API_TOKEN` to purge cache after a new SQLite snapshot ships).

---

## 8. Post-Launch Verification Checklist

- [ ] `GET https://your-domain.co.uk/api/health` returns `200 OK` with expected school count (`~5,000` after full load).
- [ ] `GET https://your-domain.co.uk/robots.txt` references `https://your-domain.co.uk/sitemap.xml` and disallows `/api/`, `/shortlist`, `/signin`.
- [ ] `GET https://your-domain.co.uk/sitemap.xml` lists all open `/school/*` and `/trust/*` URLs; submit it in **Google Search Console**.
- [ ] `GET https://your-domain.co.uk/privacy` and `/terms` load cleanly with `200 OK` and match your OAuth Consent Screen URLs.
- [ ] Sign in with a Google account on `/signin`, save a school to `/shortlist`, verify the sync badge turns green, and confirm a private browser tab shows the synced shortlist after signing in.
- [ ] Confirm `curl -I https://your-domain.co.uk/api/auth/session` returns `Cache-Control: no-store, private` and `CF-Cache-Status: BYPASS`.
