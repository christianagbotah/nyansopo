#!/bin/bash
# 10-native.sh — rebuild native modules that need install scripts (as lightworld)
set -e
export PATH=/usr/local/bin:$PATH
cd /home/lightworld/webapps/nyansapo
command -v bunx >/dev/null && echo "bunx=$(command -v bunx)" || echo "BUNX-MISSING"
bun rebuild sharp better-sqlite3
ls node_modules/@img/sharp-libvips-linux-x64/lib/*.so >/dev/null 2>&1 && echo "SHARP-LIBVIPS-OK" || echo "SHARP-LIBVIPS-CHECK-NEEDED"
ls node_modules/better-sqlite3/build/Release/better_sqlite3.node >/dev/null && echo "SQLITE3-OK"
echo "10-NATIVE-DONE"
