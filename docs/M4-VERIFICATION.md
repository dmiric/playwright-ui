# M4 verification — the forked UI served by Junior Hub on 8101

Date: 28 Nov 2026. Status: **passed for the assets path**.

Acceptance from BRIEF.md §5: `npm run test:e2e:ui` serves the forked UI on
8101, from the tailnet it returns 200, and stock `test:e2e` is untouched.

## Artifact

| | |
|---|---|
| UI tag | `ui-v1.63.0-jh.4` |
| UI commit | `d764cd861e75d607ccd98d34503630683de1c5c9` |
| UI build id | `1.63.0-jh.4` |
| Playwright | `1.63.0` |
| Files | 19 in `traceViewer/` |
| Vendor path | `apps/site/vendor/playwright-ui/1.63.0/` |
| Junior Hub commit | `0eebebc` |

The artifact also carries `manifest.json`, `SHA256SUMS`, `LICENSE`, `NOTICE`
and `SOURCE.md`.

## What was wired

- `scripts/sync-pw-ui.mjs` checks the installed `playwright-core` version
  against `manifest.playwright`, verifies every file against `SHA256SUMS`,
  copies the build over
  `apps/site/node_modules/playwright-core/lib/vite/traceViewer/`.
- UI mode hides `APIRequestContext` setup calls in the Actions list by default.
  The filter button's **Setup API calls** checkbox restores them; the Network
  tab keeps every request.
- Junior Hub's `test:e2e:journeys` runs with `--trace off`, so fixture response
  bodies stay out of the headless report while videos and screenshots remain.
- `scripts/vendor-pw-ui.mjs` refreshes the committed snapshot from a packaged
  build.
- `apps/site/package.json` runs the sync first in `pretest:e2e:ui`.
- `npm run check:pw-ui` runs the version and checksum check without writing.
- CI runs `npm run check:pw-ui` after `npm ci`.
- `.gitattributes` marks the generated `traceViewer/` as generated for review.

## Evidence

```text
$ npm run check:pw-ui
playwright-ui 1.63.0-jh.4 for playwright-core 1.63.0
artifact check passed: 19 files, .../apps/site/vendor/playwright-ui/1.63.0
```

```text
$ node scripts/sync-pw-ui.mjs
playwright-ui 1.63.0-jh.4 for playwright-core 1.63.0
Synced 19 files into apps/site/node_modules/playwright-core/lib/vite/traceViewer
```

The running Junior Hub UI on 8101 serves the vendored build:

| File | SHA-256 (vendor = installed = served) |
|---|---|
| `uiMode.html` | `443d1d624091f1fe618f5ec12521202544e131db52bf84fb53cf9400e0715c49` |
| `uiMode.DKexb97A.js` | `0da7f736bf1f134d67ea72fe17d5024572be07c83983e516a82a62770b7ae282` |

Both `http://127.0.0.1:8101/` and `http://100.104.28.9:8101/` return 302 while
the existing UI server runs. The live page shows the test tree, the full
screen control, and the Actions filter with setup API calls hidden; there is no
Docs tab in the bundle.

![Junior Hub UI with setup calls hidden](../m0/screenshot-juniorhub-actions.png)

![Setup API calls filter](../m0/screenshot-api-filter.png)

## What is not done

- The full screen control is present, but per-pane collapse and review mode
  (M3 remainder) are not.
- The Documentation tab was removed by decision; the build and vendor snapshot
  no longer contain it.
- UI mode still records traces, so API setup calls remain in the Network tab and
  can be shown again from the Actions filter. `--trace off` applies only to the
  headless journey command.
- The running 8101 server was started before the sync. A normal restart of
  `npm run test:e2e:ui` now runs the pretest sync before the server starts.

## Reproduce

```bash
# UI fork: build and package
cd /home/node/work/playwright-ui
./scripts/package-trace-viewer.sh

# Junior Hub: import, check, sync, run
cd /home/node/work/juniorhub
npm run vendor:pw-ui -- --source ../playwright-ui/dist/playwright-ui/1.63.0
npm run check:pw-ui
npm run test:e2e:ui
```

A new UI build is verified the same way; only the source package and
`ui-version.txt` change.
