#!/bin/bash
# 80-smoke.sh — full black-box smoke test through the public origin
set -e
cd /home/lightworld/webapps/nyansapo
bash deploy/smoke.sh https://nyansapo.lightworldtech.com
echo "80-SMOKE-PASSED"
