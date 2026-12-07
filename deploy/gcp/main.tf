# ӘдебиетLab on Google Cloud's Always Free tier: one e2-micro VM (us-central1), 30 GB standard disk,
# default network. Docker Compose on the VM runs Caddy (HTTPS) + the app image + PostgreSQL —
# the same stack as the AWS CloudFormation template (deploy/vm). No Cloud SQL, load balancer or NAT.
terraform {
  required_version = ">= 1.6"
  required_providers {
    google = { source = "hashicorp/google", version = "~> 6.0" }
  }
  # State lives in a GCS bucket (5 GB free in US regions): terraform init -backend-config="bucket=<name>"
  backend "gcs" {
    prefix = "adebietlab"
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone
}

resource "google_project_service" "compute" {
  service            = "compute.googleapis.com"
  disable_on_destroy = false
}

resource "google_compute_firewall" "web" {
  name          = "adebietlab-${var.environment}-web"
  network       = "default"
  direction     = "INGRESS"
  source_ranges = ["0.0.0.0/0"]
  target_tags   = ["adebietlab-${var.environment}"]
  allow {
    protocol = "tcp"
    ports    = ["80", "443"]
  }
  depends_on = [google_project_service.compute]
}

resource "google_compute_instance" "app" {
  name         = "adebietlab-${var.environment}"
  machine_type = var.machine_type
  tags         = ["adebietlab-${var.environment}"]
  labels       = { environment = var.environment }

  boot_disk {
    initialize_params {
      image = "ubuntu-os-cloud/ubuntu-2404-lts-amd64"
      size  = 30            # Always Free: 30 GB-months of standard persistent disk
      type  = "pd-standard" # pd-balanced / pd-ssd are not free
    }
  }

  network_interface {
    network = "default"
    access_config {
      network_tier = "STANDARD"
    }
  }

  metadata = {
    startup-script = "#!/bin/sh\ncurl -fsSL ${var.bootstrap_url} | ENVIRONMENT=${var.environment} sh > /var/log/adebietlab-bootstrap.log 2>&1"
  }

  shielded_instance_config {
    enable_secure_boot = true
  }

  # Never a Spot/preemptible or larger machine: those leave the free tier.
  scheduling {
    preemptible       = false
    automatic_restart = true
  }

  depends_on = [google_project_service.compute]
}

# Optional budget alert at $1 (needs the billing account id and the Billing Budget API enabled).
resource "google_billing_budget" "guard" {
  count           = var.billing_account == "" ? 0 : 1
  billing_account = var.billing_account
  display_name    = "adebietlab-${var.environment}-1usd"
  budget_filter {
    projects = ["projects/${var.project_id}"]
  }
  amount {
    specified_amount {
      currency_code = "USD"
      units         = "1"
    }
  }
  threshold_rules {
    threshold_percent = 1.0
  }
  threshold_rules {
    threshold_percent = 1.0
    spend_basis       = "FORECASTED_SPEND"
  }
}
