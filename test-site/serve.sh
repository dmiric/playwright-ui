#!/usr/bin/env bash
# Serve the static test site. No dependencies beyond python3.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
PORT="${1:-8123}"
echo "Serving test-site on http://127.0.0.1:$PORT/"
exec python3 -m http.server "$PORT" --bind 127.0.0.1
