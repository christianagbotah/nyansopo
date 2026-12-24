#!/bin/bash
# 60-cert.sh — issue Let's Encrypt cert via webroot (root)
set -e
certbot certonly -n --webroot -w /var/www/nyansapo-acme -d nyansapo.lightworldtech.com
ls /etc/letsencrypt/live/nyansapo.lightworldtech.com/fullchain.pem >/dev/null && echo "60-CERT-DONE"
