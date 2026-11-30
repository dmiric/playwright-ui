# M0/M2 scratch harness

Stock `@playwright/test@1.63.0` with a scratch `playwright-core` whose
`lib/vite/traceViewer/` is replaced by the fork build. This is how the UI is
checked without touching Junior Hub.

## Install

```bash
cd m0
npm install --cache ../.npm-cache
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers ./node_modules/.bin/playwright install chromium
```

## Build and sync

```bash
./sync-build.sh
```

That runs `../scripts/build-trace-viewer.sh` and replaces the scratch
`playwright-core/lib/vite/traceViewer/`. The copy is disposable.

## Run

```bash
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers \
  ./node_modules/.bin/playwright test --ui \
  --ui-host=127.0.0.1 --ui-port=8102 --config=playwright.config.ts
```

Open `http://127.0.0.1:8102/`. Port 8102 keeps the harness away from Junior
Hub's 8101.

## Screenshots

```bash
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node screenshot.mjs
```

With the UI server running, the full screen check runs a journey, toggles the
mode both ways, asserts the layout and refreshes its two screenshots:

```bash
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node fullscreen-check.mjs
```

`tests/site.journey.spec.ts` drives `../test-site` on port 8123. The config
starts that server automatically, so the journey suite needs no second shell.

`tests/attachment.spec.ts` attaches a full-page screenshot to a test step. Open
it in UI mode, select it, and use the copy button under **Attachments**.

To try a saved run:

```bash
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node ../scripts/save-ui-run.mjs \
  --grep "a first-time visitor"
```

Then reload UI mode. The matching test and its status appear before live test
discovery finishes; the full live tree follows. The tree groups by role tags by
default; clear **Group by tags** in Testing Options for the file layout.

`node_modules/`, `browsers/`, `test-results/` and `playwright-report/` are
gitignored. Stop the server when the check is done.
