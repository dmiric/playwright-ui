# Saved runs in UI mode

Date: 30 Nov 2026. Status: **implemented in UI build 1.63.0-jh.9**.

## In plain terms

UI mode normally starts with every test unrun. A saved run lets a tagged test
run happen first, then lets UI mode open with those results and traces already
visible. Other tests in the tree stay unrun.

The saved format is a JSONL file of the same report events the UI test server
sends. It is produced from Playwright's blob report, and the trace resources are
kept next to it. UI mode replays only the result events for tests that still
exist in the live tree.

![Saved run loaded in UI mode](../m0/screenshot-saved-run.png)

## Generate a saved run

Run this from the project that owns the tests, not from this repository:

```bash
cd /home/node/work/juniorhub/apps/site
node /home/node/work/playwright-ui/scripts/save-ui-run.mjs --grep @journey
```

The command:

1. runs `playwright test --reporter=blob --trace=on` with the arguments you pass;
2. unpacks the blob report into `ui-saved-run/` under the current directory;
3. rewrites attachment paths to that directory;
4. copies `report.jsonl` to the installed
   `playwright-core/lib/vite/traceViewer/ui-saved-run.jsonl`.

Only tests matching `--grep` are saved. Pass a regex for several tags:

```bash
node /home/node/work/playwright-ui/scripts/save-ui-run.mjs --grep "@journey|@sponsor"
```

If tests fail, the command still saves the report and exits non-zero. The
failures and their traces are visible in the saved run.

## Open it

Start UI mode after the save. The loader fetches `./ui-saved-run.jsonl` when the
test list has loaded; the matching tests show their status and duration, and
selecting one loads its saved trace.

The UI asset sync (`npm run pretest:e2e:ui`) deletes and replaces the installed
trace viewer directory, including `ui-saved-run.jsonl`. Preserve it in the sync
before starting UI mode:

```js
const savedRun = path.join(target, 'ui-saved-run.jsonl');
const saved = fs.existsSync(savedRun) ? fs.readFileSync(savedRun) : undefined;
fs.rmSync(target, { recursive: true, force: true });
fs.cpSync(path.join(sourceDir, 'traceViewer'), target, { recursive: true });
if (saved)
  fs.writeFileSync(savedRun, saved);
```

With that preservation, run the save command first and then
`npm run test:e2e:ui`. If the sync does not preserve the file, restart the UI
without that script and run the save again before opening the page.

## Files and limits

```text
ui-saved-run/
  report.jsonl
  resources/*.zip
```

- Keep `ui-saved-run/`; the trace paths point into it.
- The saved JSONL is copied next to the installed `uiMode.html`. It is not part
  of the packaged UI artifact.
- The saved run is static. Running tests in UI mode updates the live results;
  the file is unchanged until the command runs again.
- Remove `ui-saved-run.jsonl` from the installed trace viewer, or rerun the
  command with another tag, to clear the preload.
- The result-event replay uses the UI's main receiver. The stock per-run
  receiver stays reserved for live runs.
