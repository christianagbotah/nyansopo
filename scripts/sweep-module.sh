#!/bin/bash
# Module sweep via command palette (keyboard-driven, ref-free).
# Prints: label | h1 candidates | cumulative console errors (excluding clean lines)
set -u
LABEL="$1"
agent-browser press Escape >/dev/null 2>&1
agent-browser wait 400 >/dev/null 2>&1
agent-browser press Control+k >/dev/null 2>&1
agent-browser wait 700 >/dev/null 2>&1
REF=$(agent-browser snapshot -i 2>/dev/null | rg -o 'combobox \[expanded=true, ref=e[0-9]+' | rg -o 'e[0-9]+' | head -1)
if [ -z "$REF" ]; then echo "$LABEL | PALETTE-FAILED | (no combobox)"; exit 0; fi
agent-browser fill "@$REF" "$LABEL" >/dev/null 2>&1
agent-browser wait 700 >/dev/null 2>&1
agent-browser press Enter >/dev/null 2>&1
agent-browser wait 3000 >/dev/null 2>&1
ERRS=$(agent-browser errors 2>/dev/null | rg -v "✓|✗ 0|^$" | head -3 | tr '\n' ' ')
H1S=$(agent-browser snapshot -c 2>/dev/null | rg "heading .*\[level=1" | sed -E 's/.*heading "([^"]+)".*/\1/' | tr '\n' ';' )
echo "$LABEL | h1: ${H1S:-<none>} | errors: ${ERRS:-none}"
