#!/usr/bin/env bash
set -euo pipefail

# One-command deploy to Google Cloud Run (europe-west1 Belgium — Tier 1 Always Free)
# Usage: PROJECT_ID=your-gcp-project ./deploy/cloudrun-deploy.sh

PROJECT_ID="${PROJECT_ID:?Set PROJECT_ID=your-gcp-project-id}"
REGION="europe-west1"
SERVICE="schoollens-england"
REPO="schoollens"
IMAGE="${REGION}-docker.pkg.dev/${PROJECT_ID}/${REPO}/${SERVICE}:latest"

echo "==> Ensuring Artifact Registry repo exists in ${REGION}..."
gcloud artifacts repositories describe "${REPO}" \
  --location="${REGION}" --project="${PROJECT_ID}" >/dev/null 2>&1 || \
  gcloud artifacts repositories create "${REPO}" \
    --repository-format=docker \
    --location="${REGION}" \
    --project="${PROJECT_ID}"

echo "==> Setting Artifact Registry cleanup policy (keep latest 2 images to stay under 0.5 GB free tier)..."
gcloud artifacts repositories set-cleanup-policies "${REPO}" \
  --location="${REGION}" \
  --project="${PROJECT_ID}" \
  --policy=- <<'EOF'
[
  {
    "name": "keep-latest-2",
    "action": {"type": "Keep"},
    "mostRecentVersions": {"keepCount": 2}
  }
]
EOF

echo "==> Building container with Cloud Build..."
gcloud builds submit --tag "${IMAGE}" --project="${PROJECT_ID}" .

ENV_VARS="SCHOOLS_DB_PATH=/app/data/schools.sqlite"
[ -n "${AUTH_SECRET:-}" ] && ENV_VARS="${ENV_VARS},AUTH_SECRET=${AUTH_SECRET}"
[ -n "${GOOGLE_CLIENT_ID:-}" ] && ENV_VARS="${ENV_VARS},GOOGLE_CLIENT_ID=${GOOGLE_CLIENT_ID}"
[ -n "${GOOGLE_CLIENT_SECRET:-}" ] && ENV_VARS="${ENV_VARS},GOOGLE_CLIENT_SECRET=${GOOGLE_CLIENT_SECRET}"
[ -n "${APP_URL:-}" ] && ENV_VARS="${ENV_VARS},APP_URL=${APP_URL}"
[ -n "${USER_DATA_GCS_BUCKET:-}" ] && ENV_VARS="${ENV_VARS},USER_DATA_GCS_BUCKET=${USER_DATA_GCS_BUCKET}"

echo "==> Deploying to Cloud Run (min=0, max=3, 512Mi, Tier 1 free tier)..."
gcloud run deploy "${SERVICE}" \
  --image="${IMAGE}" \
  --region="${REGION}" \
  --project="${PROJECT_ID}" \
  --platform=managed \
  --allow-unauthenticated \
  --memory=512Mi \
  --cpu=1 \
  --min-instances=0 \
  --max-instances=3 \
  --concurrency=80 \
  --set-env-vars="${ENV_VARS}"

echo "==> Deployed! Check /api/health and /signin on your Cloud Run URL."
