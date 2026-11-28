# Junior Hub test UI fork

A fork of [Playwright](https://github.com/microsoft/playwright) that owns the
test UI in `packages/trace-viewer`. Junior Hub adds a Documentation tab,
collapsible panes and a review mode, then copies the built UI over the stock
`playwright-core` assets. The runner, the test server and the WebSocket
protocol stay stock.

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
| M2 | First slice done against a fixture map: Docs tab, test and step resolution, gap state |
| M3 | In progress: full screen toggle done; pane collapse and review mode remain |
| M4 | Assets path done: `ui-v1.63.0-jh.1` vendored and served on 8101; the docs map waits for M1 |
| M1, M5 | Not started |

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

Junior Hub owns the copy step. It joins the two repositories with two things:

1. The contents of `packages/playwright-core/lib/vite/traceViewer/`, copied
   over `apps/site/node_modules/playwright-core/lib/vite/traceViewer/`.
2. `test-docs.map.json`, copied next to `uiMode.html` in the same directory.

The UI fetches `./test-docs.map.json` from its own origin and treats a missing
or malformed file as "no documentation yet". No proxy, no package override and
no server patch.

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
| `packages/trace-viewer/src/ui/testDocs.ts` | New: map loader, test key resolution, step resolution |
| `packages/trace-viewer/src/ui/docsTab.tsx` | New: Documentation tab |
| `packages/trace-viewer/src/ui/docsTab.css` | New: styles |
| `packages/trace-viewer/src/ui/workbench.tsx` | `testCase` prop and Docs tab; shared with the HTML report, so null-safe without a map |
| `packages/trace-viewer/src/ui/uiModeTraceView.tsx` | Pass `item.testCase` and the full screen state to the workbench |
| `packages/trace-viewer/src/ui/snapshotTab.tsx` | Full screen button beside the new-tab button; full screen frame sizing |
| `packages/trace-viewer/src/ui/snapshotTab.css` | Full screen frame padding and shadow |
| `packages/trace-viewer/src/ui/actionList.css` | Action titles and subtitles wrap; chevron and duration stay on the first line |
| `packages/trace-viewer/src/ui/uiModeView.tsx` | Full screen state; hides the test sidebar; collapse and review mode planned |
| `packages/trace-viewer/src/ui/uiModeView.css` | Full screen sidebar hiding; collapse rules planned |
| `packages/trace-viewer/src/ui/reviewLayout.ts` | Planned for M3: layout state and `localStorage` persistence |
| `packages/trace-viewer/src/uiMode.tsx` | Planned: load the map, own review-mode state, set the window title |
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
loaded from this build. M2's first slice is in
[docs/M2-VERIFICATION.md](docs/M2-VERIFICATION.md): test-level docs, step-level
docs and the gap state, all captured from the scratch harness. The M3 full
screen toggle is in [docs/M3-FULLSCREEN.md](docs/M3-FULLSCREEN.md). The harness
is in `m0/`.

One contract detail: map keys are relative to the Playwright test directory
(`mentor/onboarding.e2e.spec.ts`), while the UI has the absolute test file. The
UI tries the `rootDir`-relative key first, then the longest key that is a path
suffix of the test file. The generator can therefore key by test-directory path
without the UI needing a `testDir` value it does not receive.

The remaining milestones are in BRIEF.md §5. The distribution and change loop
is in [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md), the M4 evidence in
[docs/M4-VERIFICATION.md](docs/M4-VERIFICATION.md), and the rebase procedure for
a new Playwright tag in [docs/UPSTREAM.md](docs/UPSTREAM.md).
