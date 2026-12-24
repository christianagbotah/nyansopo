#!/bin/bash
# 50-nginx-http.sh — ACME webroot + HTTP vhost (TLS bootstrap step 1) (root)
set -e
mkdir -p /var/www/nyansapo-acme
cat > /usr/local/apps/nginx/etc/conf.d/zzz-nyansapo.conf <<'EOF'
# Nyansapo — Ghana School Management Cloud. Added 2026-12-24, follows the
# house pattern (zzz-*.conf). App itself sends CSP/HSTS/XFO (next.config.ts),
# so this vhost adds no headers of its own.
server {
    listen 163.245.212.15:80;
    listen [2604:a00:50:183:216:3eff:fe33:89e4]:80;
    server_name nyansapo.lightworldtech.com;
    root /var/www/nyansapo-acme;

    location ^~ /.well-known/acme-challenge/ {
        default_type text/plain;
        try_files $uri =404;
    }
    location / {
        return 308 https://nyansapo.lightworldtech.com$request_uri;
    }
}
EOF
nginx -t && systemctl reload nginx && echo "50-NGINX-HTTP-DONE"
