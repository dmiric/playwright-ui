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

That runs `../scripts/build-trace-viewer.sh`, replaces the scratch
`playwright-core/lib/vite/traceViewer/`, and copies `test-docs.map.json` next to
`uiMode.html`. The map is the same contract Junior Hub uses.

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
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node screenshot-docs.mjs
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node screenshot-step-docs.mjs
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node screenshot-docs-gap.mjs
```

With the UI server running, the full screen check runs a journey, toggles the
mode both ways, asserts the layout and refreshes its two screenshots:

```bash
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node fullscreen-check.mjs
```

`test-docs.map.json` maps `tests/example.spec.ts` at test level, its
`reads the heading` step, and deliberately leaves the second test unmapped so
the gap state is testable.

`tests/site.journey.spec.ts` drives `../test-site` on port 8123. The config
starts that server automatically, so the journey suite needs no second shell.

`node_modules/`, `browsers/`, `test-results/` and `playwright-report/` are
gitignored. Stop the server when the check is done.
