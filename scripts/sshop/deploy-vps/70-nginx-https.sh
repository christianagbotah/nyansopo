#!/bin/bash
# 70-nginx-https.sh — HTTPS vhost, proxy to loopback 3170 (root)
set -e
cat >> /usr/local/apps/nginx/etc/conf.d/zzz-nyansapo.conf <<'EOF'
server {
    listen 163.245.212.15:443 ssl;
    listen [2604:a00:50:183:216:3eff:fe33:89e4]:443 ssl;
    http2 on;
    server_name nyansapo.lightworldtech.com;
    ssl_certificate /etc/letsencrypt/live/nyansapo.lightworldtech.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/nyansapo.lightworldtech.com/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_session_timeout 1d;
    ssl_session_cache shared:nyansapo_ssl:10m;
    ssl_session_tickets off;

    access_log /usr/local/apps/nginx/var/log/nyansapo.lightworldtech.log;
    error_log /usr/local/apps/nginx/var/log/nyansapo.lightworldtech.err;

    # school data imports (bulk students/results) go through edge
    client_max_body_size 32m;

    location / {
        proxy_pass http://127.0.0.1:3170;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header X-Forwarded-Port 443;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_connect_timeout 10s;
        proxy_send_timeout 300s;
        # offline-sync channel streams long-lived responses
        proxy_read_timeout 300s;
        proxy_buffering off;
        proxy_redirect off;
    }
}
EOF
nginx -t && systemctl reload nginx && echo "70-NGINX-HTTPS-DONE"
