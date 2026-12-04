# Junior Hub test UI fork

A fork of [Playwright](https://github.com/microsoft/playwright) that owns the
test UI in `packages/trace-viewer`. Junior Hub adds a full screen mode, layout
changes, an Actions filter for setup API calls, single-open action branches and
a screenshot copy button, then copies the built UI over
the stock `playwright-core` assets. The runner, the test server and the
WebSocket protocol stay stock. The Documentation tab from the original brief
was dropped by decision on 28 Nov 2026.

[BRIEF.md](BRIEF.md) is the specification. It is copied verbatim from Junior Hub
commit `8c4e934` (`docs/PW-UI-FORK-BRIEF.md` on `develop`).

## Pin

| | |
|---|---|
| Upstream | `microsoft/playwright` |
| Fork | `https://github.com/dmiric/playwright-ui` |
| Tag | `v1.63.0` |
| Commit | `1b025d7e20a026371cd5f98ba0cdce48892737c8` (`chore: mark v1.63.0`) |
| Junior Hub runner | `@playwright/test@1.63.0` / `playwright-core@1.63.0` |
| Licence | Apache-2.0; see `LICENSE` and `NOTICE` |

The tag is the same runner version Junior Hub has installed. The fork must not
be used with a different `playwright-core`: the UI speaks a private WebSocket
protocol that is not stable across releases.

| Milestone | State |
|---|---|
| M0 | Done: the fork builds and the stock UI loads from it |
| M3 | In progress: full screen toggle done; pane collapse and review mode remain |
| M4 | Assets path done; `ui-v1.63.0-jh.26` is ready for the Junior Hub handoff |
| M1, M2, M5 | Dropped: the Documentation tab is not part of the UI |

## Build

Install once:

```bash
npm ci --cache .npm-cache
```

Build only the package this fork owns:

```bash
./scripts/build-trace-viewer.sh
```

The script runs Vite in `packages/trace-viewer` and writes to:

```text
packages/playwright-core/lib/vite/traceViewer/
```

For `v1.63.0` that is 19 files, 1.7 MB, including `uiMode.html`,
`uiMode.CU5KtEkS.js`, `uiMode.CyMfwkXJ.css` and `sw.bundle.js`.

`npm_package_version` has to be set to the root package version during the
build. Vite bakes `__APP_VERSION__` into the trace-viewer entry, and the stock
build uses it in the trace viewer's about box. Calling Vite directly without
that variable produces a different `index.*.js` hash.

The output is byte-identical to the stock assets shipped in
`playwright-core@1.63.0`. Check that when changing the build:

```bash
diff -rq packages/playwright-core/lib/vite/traceViewer \
  /home/node/work/juniorhub/apps/site/node_modules/playwright-core/lib/vite/traceViewer
```

## Integration contract

Junior Hub owns the copy step. It joins the two repositories with one thing:
the contents of `packages/playwright-core/lib/vite/traceViewer/`, copied over
`apps/site/node_modules/playwright-core/lib/vite/traceViewer/`. No proxy, no
package override and no server patch.

In UI mode, actions with `class: APIRequestContext` are hidden from the Actions
list by default. The filter button has a **Setup API calls** checkbox to show
them again; the Network tab keeps every request. This keeps journey fixture
JSON out of the action list without dropping trace detail.

Two operational rules from the brief:

- Bump a version query or unregister the service worker when the build id
  changes. A browser that has run the old UI can otherwise keep serving
  `sw.bundle.js` from cache.
- `npm ci` wipes the copy. Junior Hub wires the copy as `pretest:e2e:ui`; the
  copied files are disposable and are not committed.

## Files this fork expects to touch

The list is deliberately short so a Playwright upgrade is a rebase, not a
merge:

| File | Change |
|---|---|
| `packages/trace-viewer/src/ui/workbench.tsx` | Full screen props, pane hiding and the setup-API Actions filter |
| `packages/web/src/components/treeView.tsx` | Opt-in second-click toggle and single-expanded-branch support |
| `packages/trace-viewer/src/ui/uiModeTraceView.tsx` | Pass the full screen state to the workbench |
| `packages/trace-viewer/src/ui/snapshotTab.tsx` | Full screen button beside the new-tab button; full screen frame sizing |
| `packages/trace-viewer/src/ui/snapshotTab.css` | Full screen frame padding and shadow |
| `packages/trace-viewer/src/ui/uiModeTestListView.tsx` | Test tree opens expanded, expands new items, and keeps its scroll position on selection |
| `packages/trace-viewer/src/ui/qa.ts` | QA manifest, route matching and saved index |
| `packages/trace-viewer/src/ui/qaContext.tsx` | QA marks and opened state |
| `scripts/qa-change.mjs` | Append-only QA ledger CLI |
| `scripts/qa-review-server.mjs` | SQLite-backed QA service |
| `scripts/qa-db.mjs` | SQLite schema and data layer |
| `scripts/qa-review.mjs` | Agent review queue CLI |
| `scripts/qa-affected.mjs` | Affected-journey selection |
| `scripts/qa-diff.mjs` | Screenshot hash diff |
| `packages/trace-viewer/src/ui/reviewPane.tsx` | Preview review drawer |
| `packages/trace-viewer/src/ui/reviewsTab.tsx` | Review ledger tab |
| `packages/web/src/components/treeView.tsx` | Opt-in per-item class and selection-scroll control |
| `packages/playwright/src/isomorphic/testTree.ts` | Opt-in tag grouping for the UI tree |
| `packages/trace-viewer/src/ui/actionList.tsx` | Second-click toggle, one open branch, and copy icon on image attachments |
| `packages/trace-viewer/src/ui/actionList.css` | Action titles and subtitles wrap; chevron and duration stay on the first line |
| `packages/trace-viewer/src/ui/attachmentsTab.tsx` | Copy/download button on image attachments |
| `packages/trace-viewer/src/ui/attachmentsTab.css` | Attachment action/status layout |
| `packages/trace-viewer/src/ui/attachmentUtils.ts` | Shared attachment URLs, image selection and clipboard/download helper |
| `packages/trace-viewer/src/ui/savedRun.ts` | Replays a saved tagged tree and results into UI mode |
| `scripts/save-ui-run.mjs` | Runs tagged tests, saves the report and installs the preload file |
| `packages/trace-viewer/src/ui/uiModeView.tsx` | Full screen state; hides the test sidebar; collapse and review mode planned |
| `packages/trace-viewer/src/ui/uiModeView.css` | Full screen sidebar hiding; collapse rules planned |
| `packages/trace-viewer/src/ui/reviewLayout.ts` | Planned for M3: layout state and `localStorage` persistence |
| `packages/trace-viewer/src/uiMode.tsx` | Planned: own review-mode state, set the window title |
| `packages/trace-viewer/uiMode.html` | Planned: window title / identity |
| `README.md` | Two-line fork banner so the repository is not mistaken for an official distribution |

`workbench.tsx` is shared with `playwright-report`. A test report has no docs
map, so the new tab must render an empty state rather than fail.

## Rebase story

On each Playwright bump:

```bash
# The clone is shallow, so fetch the next tag by name instead of --tags.
git fetch --depth 1 upstream refs/tags/v1.64.0:refs/tags/v1.64.0
git rebase --onto v1.64.0 v1.63.0 develop
./scripts/build-trace-viewer.sh
# re-run the M0 check and copy the build into the scratch runner
```

Re-run the M0 check before touching the rebased source. If the stock UI does not
load, the rebase broke the protocol or the asset layout, and that is cheaper to
find before editing the UI.

## Verification

M0 is recorded in [docs/M0-VERIFICATION.md](docs/M0-VERIFICATION.md): exact
commands, output hashes, the served assets and a screenshot of the stock UI
loaded from this build. The M3 full screen toggle is in
[docs/M3-FULLSCREEN.md](docs/M3-FULLSCREEN.md), the Actions-tree rules in
[docs/ACTION-TREE.md](docs/ACTION-TREE.md), and screenshot copying in
[docs/SCREENSHOT-COPY.md](docs/SCREENSHOT-COPY.md), and saved runs in
[docs/SAVED-RUN.md](docs/SAVED-RUN.md), tag grouping in
[docs/TREE-GROUPING.md](docs/TREE-GROUPING.md), and QA marks in
[docs/QA-MARKS.md](docs/QA-MARKS.md), mobile layout in
[docs/MOBILE.md](docs/MOBILE.md), and reviews in
[docs/REVIEWS.md](docs/REVIEWS.md), and data ownership in
[docs/QA-DATA.md](docs/QA-DATA.md). The harness is in `m0/`.

The remaining milestones are in BRIEF.md §5. The distribution and change loop
is in [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md), and the rebase procedure for
a new Playwright tag in [docs/UPSTREAM.md](docs/UPSTREAM.md). The next Junior Hub
update is in [docs/JUNIOR-HUB-HANDOFF.md](docs/JUNIOR-HUB-HANDOFF.md).
