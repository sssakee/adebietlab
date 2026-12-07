#!/bin/sh
# One-time setup (run in Cloud Shell): state bucket + keyless GitHub Actions access (Workload Identity Federation).
# Usage: sh deploy/gcp/bootstrap-ci.sh <project-id>
set -eu
PROJECT=$1
REPO=sssakee/adebietlab
NUM=$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')
gcloud config set project "$PROJECT"
gcloud services enable compute.googleapis.com iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com storage.googleapis.com

BUCKET="$PROJECT-adebietlab-tfstate"
gcloud storage buckets describe "gs://$BUCKET" >/dev/null 2>&1 || gcloud storage buckets create "gs://$BUCKET" --location=us-central1 --uniform-bucket-level-access

SA="adebietlab-deploy@$PROJECT.iam.gserviceaccount.com"
gcloud iam service-accounts describe "$SA" >/dev/null 2>&1 || gcloud iam service-accounts create adebietlab-deploy --display-name="GitHub deploy"
for role in roles/compute.instanceAdmin.v1 roles/compute.securityAdmin roles/serviceusage.serviceUsageAdmin roles/iam.serviceAccountUser; do
  gcloud projects add-iam-policy-binding "$PROJECT" --member="serviceAccount:$SA" --role="$role" --condition=None >/dev/null
done
gcloud storage buckets add-iam-policy-binding "gs://$BUCKET" --member="serviceAccount:$SA" --role=roles/storage.objectAdmin >/dev/null

gcloud iam workload-identity-pools describe github --location=global >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools create github --location=global --display-name="GitHub"
gcloud iam workload-identity-pools providers describe github --workload-identity-pool=github --location=global >/dev/null 2>&1 || \
  gcloud iam workload-identity-pools providers create-oidc github --location=global --workload-identity-pool=github \
    --issuer-uri=https://token.actions.githubusercontent.com \
    --attribute-mapping="google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition="assertion.repository=='$REPO' && assertion.ref=='refs/heads/main'"
gcloud iam service-accounts add-iam-policy-binding "$SA" --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$NUM/locations/global/workloadIdentityPools/github/attribute.repository/$REPO" >/dev/null

echo "GitHub → Settings → Secrets and variables → Actions → Variables:"
echo "  GCP_PROJECT_ID=$PROJECT"
echo "  GCP_TF_STATE_BUCKET=$BUCKET"
echo "  GCP_SERVICE_ACCOUNT=$SA"
echo "  GCP_WIF_PROVIDER=projects/$NUM/locations/global/workloadIdentityPools/github/providers/github"
