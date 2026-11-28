# M0 verification — the stock UI loads from the fork build

Date: 28 Nov 2026. Status: **passed**.

Acceptance from BRIEF.md §5: clone the pinned tag, build
`packages/trace-viewer`, copy the output over a scratch `playwright-core`, start
the stock test server with `--ui`, and show the stock UI loading from that
build.

## Environment

| | |
|---|---|
| Work tree | `/home/node/work/playwright-ui` |
| Node / npm | 24.22.3 / 11.19.1 |
| Base | `v1.63.0`, commit `1b025d7e20a026371cd5f98ba0cdce48892737c8` |
| Scratch runner | `@playwright/test@1.63.0` in `m0/` |
| Build output | `packages/playwright-core/lib/vite/traceViewer/` |
| Scratch assets | `m0/node_modules/playwright-core/lib/vite/traceViewer/` |
| Server | `http://127.0.0.1:8102` (`--ui-host=127.0.0.1 --ui-port=8102`) |

Port 8102 is used so the M0 check cannot collide with Junior Hub's 8101. The
`--ui-host` and `--ui-port` flags are stock; only their values differ here.

## Commands

### 1. Install the monorepo

```bash
cd /home/node/work/playwright-ui
npm ci --cache .npm-cache
```

Result: `added 622 packages in 10s`, `node_modules` 438 MB. The default npm
cache at `/home/node/.npm` is not writable from this container, so the cache
lives in the work tree and is gitignored.

### 2. Build the owned package

```bash
./scripts/build-trace-viewer.sh
```

The script is equivalent to:

```bash
rm -rf packages/playwright-core/lib/vite/traceViewer
cd packages/trace-viewer
npm_package_version=1.63.0 ../../node_modules/.bin/vite build --clearScreen=false
```

Result:

```text
✓ built in 52ms
Built trace-viewer 1.63.0 into:
  /home/node/work/playwright-ui/packages/playwright-core/lib/vite/traceViewer
Files: 19, size: 1.7M
```

`npm_package_version` is required. The Vite config bakes
`__APP_VERSION__ = JSON.stringify(process.env.npm_package_version)` into the
trace viewer entry, and the stock build renders `1.63.0` in its about box.
Without the variable the `index.*.js` chunk differs by two bytes and gets a
different hash. With it, the whole directory is byte-identical to the stock
assets.

### 3. Compare with the stock assets

```bash
diff -rq packages/playwright-core/lib/vite/traceViewer \
  /home/node/work/juniorhub/apps/site/node_modules/playwright-core/lib/vite/traceViewer
```

Result: no output, exit code 0. The fork build reproduces the exact 19 files
that `playwright-core@1.63.0` ships.

### 4. Install the scratch runner

```bash
cd m0
npm install --no-audit --no-fund --cache ../.npm-cache
```

Result: `added 3 packages in 2s` (`@playwright/test`, `playwright`,
`playwright-core`, all 1.63.0).

### 5. Copy the fork build over the scratch `playwright-core`

```bash
rm -rf m0/node_modules/playwright-core/lib/vite/traceViewer
cp -a packages/playwright-core/lib/vite/traceViewer \
  m0/node_modules/playwright-core/lib/vite/traceViewer
diff -rq m0/node_modules/playwright-core/lib/vite/traceViewer \
  packages/playwright-core/lib/vite/traceViewer
```

Result: no output, exit code 0.

### 6. Start the stock test server

```bash
cd m0
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers \
  ./node_modules/.bin/playwright test --ui \
  --ui-host=127.0.0.1 --ui-port=8102 --config=playwright.config.ts
```

Result: `Listening on http://127.0.0.1:8102`.

`GET /` returned the stock redirect:

```text
HTTP/1.1 302 Found
Location: ./trace/uiMode.html?ws=337bb5ff72838835b61112aa7743ee31
```

### 7. Check the served bytes

The server serves the patched directory, not a cached stock copy:

```text
$ curl -sS http://127.0.0.1:8102/trace/uiMode.html
...
<script type="module" crossorigin src="./uiMode.CU5KtEkS.js"></script>
```

| File | SHA-256 (served = fork build) |
|---|---|
| `uiMode.html` | `c6e92923ea7f2b617db3a2128ac8889c6c1461a77764651588e0111b729c3a3d` |
| `uiMode.CU5KtEkS.js` | `0c0dc5e0c822c27e60420a5c1659683fda89398f1561e43608f9d829eafdc197` |
| `sw.bundle.js` | `37b230329280e28e32b03df20738d2ed3bfd0ea45b408a69213158bb8400adb3` |

The same hashes are produced by the fork build and by the copy under
`m0/node_modules/playwright-core`.

### 8. Screenshot

```bash
cd m0
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node screenshot.mjs
```

The script follows `/` to `/trace/uiMode.html?ws=…`, waits for `.ui-mode`, and
writes `m0/screenshot-stock-ui.png` (1440 × 900).

```text
title: Playwright Test
url: http://127.0.0.1:8102/trace/uiMode.html?ws=337bb5ff72838835b61112aa7743ee31
script: ./uiMode.CU5KtEkS.js
```

![Stock UI loaded from the fork build](../m0/screenshot-stock-ui.png)

The screenshot shows the four areas the brief names: test tree (left), actions
and trace workbench (middle), browser view (right) and the bottom detail pane
with its tab strip. That is the stock layout the fork starts from.

## What this proves, and what it does not

Proved:

- `packages/trace-viewer` builds with the pinned toolchain.
- The output lands where the stock server reads it.
- The stock server serves the fork build on its normal routes, including the
  WebSocket token redirect and the service worker.
- The rendered UI is the stock UI, byte-for-byte and visually.

Not yet proved, and not part of M0:

- Running a test from the UI and opening a real trace.
- The docs panel, collapse controls and review mode.
- Serving on `0.0.0.0:8101` from Junior Hub and from the phone.

## Reproduce

1. `npm ci --cache .npm-cache`
2. `./scripts/build-trace-viewer.sh`
3. `cd m0 && npm install --cache ../.npm-cache`
4. Copy the build over `m0/node_modules/playwright-core/lib/vite/traceViewer/`.
5. `PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers ./node_modules/.bin/playwright test --ui --ui-host=127.0.0.1 --ui-port=8102`
6. Open `http://127.0.0.1:8102/`, or run the screenshot command above.

The M0 browser is installed under `m0/browsers/` and is gitignored. Stop the
server when the check is done.
