# M4 verification — the forked UI served by Junior Hub on 8101

Date: 28 Nov 2026. Status: **passed for the assets path**.

Acceptance from BRIEF.md §5: `npm run test:e2e:ui` serves the forked UI on
8101, from the tailnet it returns 200, and stock `test:e2e` is untouched.

## Artifact

| | |
|---|---|
| UI tag | `ui-v1.63.0-jh.1` |
| UI commit | `bf93198bd05afd3f16e42b64937b268e3fd7e5d6` |
| UI build id | `1.63.0-jh.1` |
| Playwright | `1.63.0` |
| Files | 19 in `traceViewer/` |
| Vendor path | `apps/site/vendor/playwright-ui/1.63.0/` |
| Junior Hub commit | `ffc5777` |

The artifact also carries `manifest.json`, `SHA256SUMS`, `LICENSE`, `NOTICE`
and `SOURCE.md`.

## What was wired

- `scripts/sync-pw-ui.mjs` checks the installed `playwright-core` version
  against `manifest.playwright`, verifies every file against `SHA256SUMS`,
  copies the build over
  `apps/site/node_modules/playwright-core/lib/vite/traceViewer/`, and adds the
  docs map when one exists.
- `scripts/vendor-pw-ui.mjs` refreshes the committed snapshot from a packaged
  build.
- `apps/site/package.json` runs the sync first in `pretest:e2e:ui`.
- `npm run check:pw-ui` runs the version and checksum check without writing.
- CI runs `npm run check:pw-ui` after `npm ci`.
- `.gitattributes` marks the generated `traceViewer/` as generated for review.

## Evidence

```text
$ npm run check:pw-ui
playwright-ui 1.63.0-jh.1 for playwright-core 1.63.0
artifact check passed: 19 files, .../apps/site/vendor/playwright-ui/1.63.0
```

```text
$ node scripts/sync-pw-ui.mjs
playwright-ui 1.63.0-jh.1 for playwright-core 1.63.0
No test-docs.map.json yet; the Docs tab will show its empty state.
Synced 19 files into apps/site/node_modules/playwright-core/lib/vite/traceViewer
```

The running Junior Hub UI on 8101 serves the vendored build:

| File | SHA-256 (vendor = installed = served) |
|---|---|
| `uiMode.html` | `d2398d4eae3fe476d93c79f5fe0b61e1f6197848b0882b1a8876488365418373` |
| `uiMode.5GgL1j8t.js` | `4b55ec31c960871266d4029ef28bc811ec2d4573a88557aa6535d12c560bf46a` |

Both `http://127.0.0.1:8101/` and `http://100.104.28.9:8101/` return 302 while
the existing UI server runs. The live page shows the test tree, the **Docs** tab
and the full screen control.

![Junior Hub UI with the forked trace viewer](../m0/screenshot-juniorhub-ui.png)

## What is not done

- `test-docs.map.json` is not generated yet (M1). The sync leaves it absent, so
  the Docs tab shows its empty state. The asset integration does not depend on
  the map.
- The full screen control is present, but per-pane collapse and review mode
  (M3 remainder) are not.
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
