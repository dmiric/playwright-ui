#!/usr/bin/env bash
# Rebuild the fork UI and install it, plus the docs map, into the scratch
# playwright-core. This is the local equivalent of Junior Hub's sync step.
set -euo pipefail

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
ROOT=$(cd "$HERE/.." && pwd)
ASSETS="$HERE/node_modules/playwright-core/lib/vite/traceViewer"

if [[ ! -d "$ASSETS" ]]; then
  echo "Scratch playwright-core is missing. Run npm install in m0/ first." >&2
  exit 1
fi

"$ROOT/scripts/build-trace-viewer.sh"

rm -rf "$ASSETS"
cp -a "$ROOT/packages/playwright-core/lib/vite/traceViewer" "$ASSETS"
cp "$HERE/test-docs.map.json" "$ASSETS/test-docs.map.json"

echo
echo "Synced into scratch playwright-core:"
echo "  $ASSETS"
echo "  $ASSETS/test-docs.map.json"
