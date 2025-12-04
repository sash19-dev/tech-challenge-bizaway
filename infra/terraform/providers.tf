terraform {
  required_version = ">= 1.0"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 5.0"
    }
  }

  # Backend removed - using local state for this challenge

}

provider "google" {
  project = var.project_id
  region  = var.region
  zone    = var.zone

  # Use service account key file for authentication
  credentials = file("${path.module}/key.json")
}

