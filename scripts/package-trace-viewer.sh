#!/usr/bin/env bash
# Build the trace viewer and package it for Junior Hub's vendor directory.
#
# Output: <out-root>/playwright-ui/<playwright-version>/
#   traceViewer/  manifest.json  SHA256SUMS  LICENSE  NOTICE  SOURCE.md
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
OUT_ROOT="${1:-$ROOT/dist}"
UI_ID="${UI_BUILD_ID:-$(tr -d '[:space:]' < "$ROOT/ui-version.txt")}"
PLAYWRIGHT_VERSION=$(node -p "require('$ROOT/package.json').version")
COMMIT=$(git -C "$ROOT" rev-parse HEAD)
TAG=$(git -C "$ROOT" describe --tags --exact-match 2>/dev/null || true)
PKG="$OUT_ROOT/playwright-ui/$PLAYWRIGHT_VERSION"

"$ROOT/scripts/build-trace-viewer.sh"

rm -rf "$PKG"
mkdir -p "$PKG/traceViewer"
cp -a "$ROOT/packages/playwright-core/lib/vite/traceViewer/." "$PKG/traceViewer/"
cp "$ROOT/LICENSE" "$ROOT/NOTICE" "$PKG/"

FILE_COUNT=$(find "$PKG/traceViewer" -type f | wc -l | tr -d ' ')
(cd "$PKG/traceViewer" && find . -type f -print0 | sort -z | xargs -0 sha256sum | sed 's|  \./|  |') > "$PKG/SHA256SUMS"

cat > "$PKG/manifest.json" <<JSON
{
  "playwright": "$PLAYWRIGHT_VERSION",
  "ui": "$UI_ID",
  "source": "https://github.com/dmiric/playwright-ui",
  "commit": "$COMMIT",
  "tag": "$TAG",
  "builtAt": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "files": $FILE_COUNT
}
JSON

cat > "$PKG/SOURCE.md" <<MD
# Playwright UI build

- Fork: https://github.com/dmiric/playwright-ui
- Commit: \`$COMMIT\`
- Tag: \`${TAG:-none}\`
- Playwright: \`$PLAYWRIGHT_VERSION\`
- UI build: \`$UI_ID\`
- Built with: \`./scripts/package-trace-viewer.sh\`

The build output is byte-identical to the stock trace viewer except for the
fork commits in this repository. It is Apache-2.0; see \`LICENSE\` and
\`NOTICE\` in this directory. This is not an official Playwright distribution.
MD

echo
echo "Packaged playwright-ui $UI_ID for Playwright $PLAYWRIGHT_VERSION:"
echo "  $PKG"
echo "  files: $FILE_COUNT, size: $(du -sh "$PKG" | cut -f1)"
