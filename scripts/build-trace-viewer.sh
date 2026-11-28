#!/usr/bin/env bash
# Build only packages/trace-viewer, the package this fork owns.
#
# The output lands in packages/playwright-core/lib/vite/traceViewer, which is
# exactly where the stock test server serves uiMode.html from.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
OUT="$ROOT/packages/playwright-core/lib/vite/traceViewer"
VERSION=$(node -p "require('$ROOT/package.json').version")

# Vite bakes __APP_VERSION__ into the trace-viewer entry. The root npm script
# sets npm_package_version for us; a direct Vite call must set it explicitly or
# the index bundle differs from the stock one.
rm -rf "$OUT"
cd "$ROOT/packages/trace-viewer"
npm_package_version="$VERSION" "$ROOT/node_modules/.bin/vite" build --clearScreen=false

echo
echo "Built trace-viewer $VERSION into:"
echo "  $OUT"
echo
echo "Files: $(find "$OUT" -type f | wc -l), size: $(du -sh "$OUT" | cut -f1)"
