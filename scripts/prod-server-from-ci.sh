#!/bin/bash
# Download the CI-built standalone server and run it locally on :3001.
# Used for production-mode module testing (the 4GB sandbox cannot build
# locally; CI runners build it green — see ci.yml artifact step).
set -eu
cd /home/z/my-project

RUN_ID="${1:-}"
if [ -z "$RUN_ID" ]; then
  TOKEN=$(head -1 .zscripts/gh-token.log)
  RUN_ID=$(curl -s -H "Authorization: Bearer $TOKEN" \
    "https://api.github.com/repos/christianagbotah/nyansopo/actions/runs?branch=main&status=success&per_page=5" \
    | python3 -c "import json,sys; runs=[r for r in json.load(sys.stdin)['workflow_runs'] if r['name']=='CI']; print(runs[0]['id'] if runs else '')")
  [ -n "$RUN_ID" ] || { echo "no successful CI run found"; exit 1; }
fi
echo "downloading artifact from run $RUN_ID"

mkdir -p /tmp/standalone-dl
TOKEN=$(head -1 .zscripts/gh-token.log)
curl -sL -H "Authorization: Bearer $TOKEN" \
  -o /tmp/standalone-dl/nyansapo-standalone.zip \
  "https://api.github.com/repos/christianagbotah/nyansopo/actions/runs/$RUN_ID/artifacts" >/dev/null 2>&1 || true

# resolve artifact archive id (API zip endpoint needs artifact id, not run id)
ART_ID=$(curl -s -H "Authorization: Bearer $TOKEN" \
  "https://api.github.com/repos/christianagbotah/nyansopo/actions/runs/$RUN_ID/artifacts" \
  | python3 -c "import json,sys; a=json.load(sys.stdin)['artifacts']; print(a[0]['id'] if a else '')")
[ -n "$ART_ID" ] || { echo "no artifact on run"; exit 1; }

curl -sL -H "Authorization: Bearer $TOKEN" \
  -o /tmp/standalone-dl/artifact.zip \
  "https://api.github.com/repos/christianagbotah/nyansopo/actions/artifacts/$ART_ID/zip"

rm -rf /tmp/standalone-dl/x && mkdir -p /tmp/standalone-dl/x
cd /tmp/standalone-dl/x && unzip -q ../artifact.zip
ls -la
TAR=$(ls *.tar.gz | head -1)
rm -rf /home/z/my-project/.next/standalone
tar -xzf "$TAR" -C /home/z/my-project
ls /home/z/my-project/.next/standalone/server.js && echo "STANDALONE READY"
