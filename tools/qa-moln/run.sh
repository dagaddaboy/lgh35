#!/usr/bin/env bash
# Röktest utan nätverk mot jsDelivr/Firebase: biblioteken hämtas från npm och serveras lokalt.
# Användning: tools/qa-moln/run.sh [ut.json] [--pt]
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"; REPO="$(cd "$HERE/../.." && pwd)"
CACHE="${QA_CACHE:-$HOME/.cache/lgh35-qa}"; mkdir -p "$CACHE"
OUT="${1:-$CACHE/result.json}"; shift || true
for spec in $(grep -o -E 'cdn\.jsdelivr\.net/npm/[a-z0-9-]+@[0-9.]+' "$REPO/index.html" | sed 's#.*/npm/##' | sort -u); do
  [ -d "$CACHE/$spec" ] && continue
  mkdir -p "$CACHE/$spec" && (cd "$CACHE/$spec" && npm pack "$spec" -q >/dev/null && tar xzf ./*.tgz --strip-components=1 && rm ./*.tgz)
done
node "$HERE/run.js" "$REPO" "$CACHE" "$OUT" "$@"
