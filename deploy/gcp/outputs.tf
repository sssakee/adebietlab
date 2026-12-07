output "public_ip" {
  value = google_compute_instance.app.network_interface[0].access_config[0].nat_ip
}

output "url" {
  description = "The site, with a Let's Encrypt certificate for <ip>.sslip.io"
  value       = "https://${replace(google_compute_instance.app.network_interface[0].access_config[0].nat_ip, ".", "-")}.sslip.io"
}
