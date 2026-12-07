variable "environment" {
  type        = string
  default     = "production"
  description = "development (runs the :dev image) or production (:prod); one VM per environment"
  validation {
    condition     = contains(["development", "production"], var.environment)
    error_message = "environment is development or production."
  }
}

variable "project_id" {
  type        = string
  description = "Google Cloud project id"
}

variable "region" {
  type        = string
  default     = "us-central1"
  description = "Always Free e2-micro regions: us-central1, us-west1, us-east1"
  validation {
    condition     = contains(["us-central1", "us-west1", "us-east1"], var.region)
    error_message = "e2-micro is free only in us-central1, us-west1 or us-east1."
  }
}

variable "zone" {
  type    = string
  default = "us-central1-a"
}

variable "machine_type" {
  type    = string
  default = "e2-micro"
  validation {
    condition     = var.machine_type == "e2-micro"
    error_message = "Only e2-micro is in the Always Free tier."
  }
}

variable "billing_account" {
  type        = string
  default     = ""
  description = "Billing account id (XXXXXX-XXXXXX-XXXXXX) for the $1 budget alert; empty = no budget"
}

variable "bootstrap_url" {
  type    = string
  default = "https://raw.githubusercontent.com/sssakee/adebietlab/main/deploy/vm/bootstrap.sh"
}
