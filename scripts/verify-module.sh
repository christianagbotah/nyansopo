#!/bin/bash
# Slow verification: navigate, long settle, extract h1 + take screenshot
set -u
LABEL="$1"; SLUG="$2"
agent-browser press Escape >/dev/null 2>&1
agent-browser wait 500 >/dev/null 2>&1
agent-browser press Control+k >/dev/null 2>&1
agent-browser wait 800 >/dev/null 2>&1
REF=$(agent-browser snapshot -i 2>/dev/null | rg -o 'combobox \[expanded=true, ref=e[0-9]+' | rg -o 'e[0-9]+' | head -1)
[ -z "$REF" ] && { echo "$LABEL | PALETTE-FAILED"; exit 0; }
agent-browser fill "@$REF" "$LABEL" >/dev/null 2>&1
agent-browser wait 800 >/dev/null 2>&1
agent-browser press Enter >/dev/null 2>&1
agent-browser wait 5000 >/dev/null 2>&1
H1S=$(agent-browser snapshot -c 2>/dev/null | rg "heading .*\[level=1" | sed -E 's/.*heading "([^"]+)".*/\1/' | tr '\n' ';')
agent-browser screenshot "/home/z/my-project/agent-ctx/w143-mod-$SLUG.png" >/dev/null 2>&1
echo "$LABEL | h1: ${H1S:-<none>}"
