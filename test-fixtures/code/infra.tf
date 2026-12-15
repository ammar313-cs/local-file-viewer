# Synthetic Terraform fixture. The Terraform grammar is not bundled (its licence is not permissive),
# so this file tests the plain-text fallback of the code renderer. Nothing applies this file.

terraform {
  required_version = ">= 1.6"
}

variable "environment" {
  type        = string
  description = "Name of the synthetic environment"
  default     = "fixture"
}

locals {
  tags = {
    owner       = "synthetic-fixture"
    environment = var.environment
  }
}

resource "null_resource" "example" {
  triggers = {
    environment = var.environment
  }
}

output "tags" {
  value = local.tags
}
