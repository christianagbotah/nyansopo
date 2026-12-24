#!/bin/bash
# 30-build.sh — production build (long; run via nohup)
set -e
export PATH=/usr/local/bin:$PATH
cd /home/lightworld/webapps/nyansapo
export DATABASE_URL="postgresql://nyansapo:__PG_APP__@127.0.0.1:55470/nyansapo?schema=public"
export CONTROL_DATABASE_URL="postgresql://nyansapo:__PG_APP__@127.0.0.1:55470/nyansapo_control?schema=public"
export PUBLIC_APP_BASE_URL="https://nyansapo.lightworldtech.com"
export NEXT_TELEMETRY_DISABLED=1
bun run build
echo "30-BUILD-DONE"
