#!/bin/bash
# 40-web.sh — production.env + systemd web service + first boot (root)
set -e
cat > /home/lightworld/private/nyansapo/production.env <<'ENVEOF'
DATABASE_URL=postgresql://nyansapo:__PG_APP__@127.0.0.1:55470/nyansapo?schema=public
CONTROL_DATABASE_URL=postgresql://nyansapo:__PG_APP__@127.0.0.1:55470/nyansapo_control?schema=public
PG_URL_BASE=postgresql://nyansapo:__PG_APP__@127.0.0.1:55470
SESSION_SECRET=__SESSION_SECRET__
PUBLIC_APP_BASE_URL=https://nyansapo.lightworldtech.com
NEXT_TELEMETRY_DISABLED=1
ENVEOF
chown lightworld:lightworld /home/lightworld/private/nyansapo/production.env
chmod 600 /home/lightworld/private/nyansapo/production.env

cat > /etc/systemd/system/nyansapo-web.service <<'EOF'
[Unit]
Description=Nyansapo standalone web/API on loopback 3170
After=network-online.target nyansapo-postgres.service
Wants=network-online.target
Requires=nyansapo-postgres.service

[Service]
Type=simple
User=lightworld
Group=lightworld
WorkingDirectory=/home/lightworld/webapps/nyansapo
EnvironmentFile=/home/lightworld/private/nyansapo/production.env
Environment=NODE_ENV=production
Environment=PORT=3170
Environment=HOSTNAME=127.0.0.1
ExecStart=/usr/local/bin/bun /home/lightworld/webapps/nyansapo/.next/standalone/server.js
Restart=on-failure
RestartSec=6
NoNewPrivileges=true
UMask=0077
LimitNOFILE=65536

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable --now nyansapo-web
sleep 6
systemctl is-active nyansapo-web
curl -fsS http://127.0.0.1:3170/api/health && echo
echo "40-WEB-DONE"
