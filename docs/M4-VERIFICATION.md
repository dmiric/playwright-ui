# M4 verification — the forked UI served by Junior Hub on 8101

Date: 28 Nov 2026. Status: **passed for the assets path**.

> The M4 checks below record the first vendored build. The current UI release
> is `ui-v1.63.0-jh.27`; its handoff is in
> [JUNIOR-HUB-HANDOFF.md](JUNIOR-HUB-HANDOFF.md).

Acceptance from BRIEF.md §5: `npm run test:e2e:ui` serves the forked UI on
8101, from the tailnet it returns 200, and stock `test:e2e` is untouched.

## Artifact

| | |
|---|---|
| UI tag | `ui-v1.63.0-jh.5` |
| UI commit | `b55d2450fdc5a189cd1aca8ccc2c5a0ddee4cf4f` |
| UI build id | `1.63.0-jh.5` |
| Playwright | `1.63.0` |
| Files | 19 in `traceViewer/` |
| Vendor path | `apps/site/vendor/playwright-ui/1.63.0/` |
| Junior Hub commit | `b855e27` |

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
- The Actions tree toggles on a second click and keeps only one branch open.
- `scripts/vendor-pw-ui.mjs` refreshes the committed snapshot from a packaged
  build.
- `apps/site/package.json` runs the sync first in `pretest:e2e:ui`.
- `npm run check:pw-ui` runs the version and checksum check without writing.
- CI runs `npm run check:pw-ui` after `npm ci`.
- `.gitattributes` marks the generated `traceViewer/` as generated for review.

## Evidence

```text
$ npm run check:pw-ui
playwright-ui 1.63.0-jh.5 for playwright-core 1.63.0
artifact check passed: 19 files, .../apps/site/vendor/playwright-ui/1.63.0
```

```text
$ node scripts/sync-pw-ui.mjs
playwright-ui 1.63.0-jh.5 for playwright-core 1.63.0
Synced 19 files into apps/site/node_modules/playwright-core/lib/vite/traceViewer
```

The running Junior Hub UI on 8101 serves the vendored build:

| File | SHA-256 (vendor = installed = served) |
|---|---|
| `uiMode.html` | `054b7faf9faddb05adb5e76936163b948a3664b557c2b5845840ff7ee9dbbe58` |
| `uiMode.BKsPx1Fy.js` | `c395b1e4bfda4bcd50bc339136a5d2e76281b055fc4ab67556aa49212dc77d86` |

Both `http://127.0.0.1:8101/` and `http://100.104.28.9:8101/` return 302 while
the existing UI server runs. The live page shows the test tree, the full
screen control, and the Actions filter with setup API calls hidden; there is no
Docs tab in the bundle.

![Junior Hub UI with setup calls hidden](../m0/screenshot-juniorhub-actions.png)

![Setup API calls filter](../m0/screenshot-api-filter.png)

Second click on a selected action expands it; opening another closes the first:

![Actions tree behaviour](../m0/screenshot-tree-behaviour.png)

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
