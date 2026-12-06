# Agents

This repository is the Junior Hub fork of Playwright's test UI. Read
[BRIEF.md](BRIEF.md) first; it is the specification. [FORK.md](FORK.md) records
the pinned version, the build output paths and the sync contract with Junior
Hub.

## Session boundary

This repository is the UI fork. A UI session only edits, builds, packages,
tags and pushes here; it does not edit `/home/node/work/juniorhub`. Finish every
chunk with a GitHub push and a handoff in
[docs/JUNIOR-HUB-HANDOFF.md](docs/JUNIOR-HUB-HANDOFF.md) naming the new tag,
artifact path and the exact commands the Junior Hub session runs.

Use the demo site in `test-site/` with the `m0/` harness to prove UI changes.
If the case is not covered, add a demo test rather than changing the app repo.

## What this project owns

- The UI only: `packages/trace-viewer`, plus opt-in props on the shared
  `packages/web/src/components/treeView.tsx`. The runner, the test server, the
  WebSocket protocol and `--ui-host` / `--ui-port` stay stock `@playwright/test`.
- The diff stays small and named. No reformatting, no dependency additions in
  v1, no changes outside `packages/trace-viewer` and the opt-in `packages/web`
  tree props except project docs and the build script.
- Apache-2.0. Keep `LICENSE` and `NOTICE`. Do not present the result as
  Playwright or use its name or logo in product copy.

## Local environment

- Work tree: `/home/node/work/playwright-ui` (persists; `/tmp` does not).
- Node 24.22.3 and npm 11.19.1, as the brief assumes.
- The default npm cache at `/home/node/.npm` is not writable from this
  container. Always install with `npm ci --cache .npm-cache`.
- Git identity: `dmiric <dmiric@users.noreply.github.com>`.
- `upstream` is `https://github.com/microsoft/playwright.git` and is read-only
  for us. `origin` is `https://github.com/dmiric/playwright-ui.git`, a GitHub
  fork of the same repository.
- Ports: `8102` is the M0 scratch server. `8101` is reserved for Junior Hub's
  `npm run test:e2e:ui`. A phone URL means the host's Tailscale address,
  `http://100.104.28.9:8101/`, and only while that server runs. Verify with
  `curl` before handing a URL over.
- Static test site: `test-site/` has home, about and contact pages and no
  build step. Serve it with `./test-site/serve.sh` on port 8123.

## Build and checks

- Install: `npm ci --cache .npm-cache`
- Build the owned package: `./scripts/build-trace-viewer.sh`
- Output: `packages/playwright-core/lib/vite/traceViewer/` (19 files, 1.7 MB
  for `v1.63.0`). The script sets `npm_package_version`, because the Vite config
  bakes `__APP_VERSION__` into the trace-viewer entry.
- M0 harness: `m0/` runs stock `@playwright/test@1.63.0` against a scratch
  `playwright-core`, with the fork build copied over its
  `lib/vite/traceViewer/`. See `docs/M0-VERIFICATION.md`.
- Before committing source changes, run `npm run flint` and rebuild. A fresh
  clone needs `npm run build` (or at least `node utils/generate_injected.js`)
  before `npm run tsc`, because the injected sources and `coreBundle` are
  generated. For docs-only changes, rebuild and re-run the M0 check if the docs
  claim a build fact.
- Long builds and browser downloads run as background jobs. End the turn rather
  than holding one stream open.
- Do not leave the M0 server, `--ui` server or a test port running after a
  check.

## Branch, commit and push

- Work on `develop`. `main` is the upstream release line; do not commit to it.
- Commit at the end of every chunk. A turn that changes a file ends with a
  commit; do not leave work uncommitted.
- One chunk, one commit. The message says what changed and why. No `wip`, no
  `misc`, no unrelated bundling.
- Do not amend commits and do not add agent or tool attribution.
- Push `develop` to `origin` at the end of a chunk. Never push to `upstream`.

## Writing

Use plain, direct English. Say who does what, in what order, and what it costs.
Do not use startup slogans, "not X, but Y" contrasts, compressed aphorisms or
abstract nouns standing in for the thing itself. Every spec opens with an
`## In plain terms` paragraph; keep tables and detail in the spec rather than in
long paragraphs.

## Where the work stands

M0 is complete: the fork builds `packages/trace-viewer` and the stock UI loads
from the output. M3 has started: the snapshot toolbar has a full screen toggle that hides the
test sidebar, timeline and properties pane while keeping the actions list and
preview. See [docs/M3-FULLSCREEN.md](docs/M3-FULLSCREEN.md).

The latest UI build is `ui-v1.63.0-jh.31`: `F9` toggles the app full screen and
clicking a test with a recorded trace opens it full screen. Setup API calls are
hidden by default, the Actions tree toggles on a second click with one open branch, and
image attachments have copy/download buttons in both the Attachments tab and
the Actions row. The test tree opens expanded, groups by role tag and does not scroll on
selection. Tagged runs can be saved
with an early tree preload. See
[docs/ACTION-TREE.md](docs/ACTION-TREE.md),
[docs/SCREENSHOT-COPY.md](docs/SCREENSHOT-COPY.md), and
[docs/SAVED-RUN.md](docs/SAVED-RUN.md), and
[docs/TREE-GROUPING.md](docs/TREE-GROUPING.md), and
[docs/REVIEWS.md](docs/REVIEWS.md) and
[docs/QA-DATA.md](docs/QA-DATA.md). Junior Hub is updated by
its own session from [docs/JUNIOR-HUB-HANDOFF.md](docs/JUNIOR-HUB-HANDOFF.md), and the release log in
[docs/CHANGELOG.md](docs/CHANGELOG.md).

The next work is per-pane collapse controls and review mode. See BRIEF.md §5
for the acceptance criteria.
