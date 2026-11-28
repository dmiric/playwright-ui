# M2 verification — Documentation tab

Date: 28 Nov 2026. Status: **implemented and verified against a fixture map**.
The real map generator (M1) is still a Junior Hub task.

Acceptance from BRIEF.md §5: selecting a step updates the panel; an unmapped
test shows the gap state naming the spec file.

## What it does

The trace workbench gets a new `Docs` tab after `Annotations`. It:

1. Fetches `./test-docs.map.json` from the origin that served `uiMode.html`.
   A 404 or malformed file is treated as "no map", not an error.
2. Resolves the selected test by file and title. The map keys are relative to
   the Playwright test directory, while the UI has the absolute file and the
   config root, so it tries the exact `rootDir`-relative key first and then
   the longest key that is a path suffix of the test file.
3. Resolves the selected step by walking `parentId` to the nearest action with
   `class: 'Test'` and `method: 'test.step'`, and reads its `title`.
4. Shows the step section when mapped, otherwise the test section, otherwise a
   gap state with the relative spec file and test title.

The panel header shows the heading, document path and the document's `Status:`
line from `docs[doc].status`. The section body is preformatted text; there is no
Markdown renderer in v1.

When there is no `TestCase` (the HTML report reuses `Workbench`), the tab says
"Select a test to see its documentation." It does not throw and does not
require a map.

## Files

| File | Change |
|---|---|
| `packages/trace-viewer/src/ui/docsTab.tsx` | New tab component and states |
| `packages/trace-viewer/src/ui/docsTab.css` | New styles |
| `packages/trace-viewer/src/ui/testDocs.ts` | Map loader, key resolution, step resolution |
| `packages/trace-viewer/src/ui/workbench.tsx` | `testCase` prop and tab registration |
| `packages/trace-viewer/src/ui/uiModeTraceView.tsx` | Pass `item.testCase` to the workbench |
| `m0/test-docs.map.json` | Fixture using the same contract as Junior Hub |
| `m0/sync-build.sh` | Build and copy assets plus map into scratch `playwright-core` |
| `m0/screenshot-docs*.mjs` | Screenshot scripts for the three states |

## Evidence

Test-level documentation, after selecting the test:

![Docs tab, test level](../m0/screenshot-docs-tab.png)

Step-level documentation, after running the test and selecting
`reads the heading`:

![Docs tab, step level](../m0/screenshot-step-docs.png)

Unmapped test, naming the spec file:

![Docs tab, gap state](../m0/screenshot-docs-gap.png)

The step panel reports `Step: reads the heading`; the gap panel reports
`example.spec.ts` and the test title.

## Reproduce

```bash
# 1. Build and install into the scratch runner, including the fixture map.
./m0/sync-build.sh

# 2. Start the stock test server on the scratch port.
cd m0
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers \
  ./node_modules/.bin/playwright test --ui \
  --ui-host=127.0.0.1 --ui-port=8102 --config=playwright.config.ts

# 3. In another shell, capture the states.
cd m0
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node screenshot-docs.mjs
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node screenshot-step-docs.mjs
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node screenshot-docs-gap.mjs
```

`npm run tsc` passes after `node utils/generate_injected.js` has generated the
injected script sources. A fresh clone needs that step, or a full
`npm run build`, before typechecking.

`npm run flint` passes eslint, tsc, check-deps, test-types, lint-tests and
lint-packages. Its `npm run doc` step cannot launch WebKit in this container
because the host lacks `libXcursor`, `libgtk-3` and `libgdk-3`; that is a host
dependency, not a code failure. Chromium and Firefox launch.

## Limits

- The fixture map is written by hand. M1's generator must emit the same shape.
- The report tab is null-safe but has not been screenshotted. It has no
  `TestCase`, so it shows the empty state.
- The tab does not yet link from a section back to the document or the spec
  line. The brief does not require that for v1.
- Collapsible panes and review mode (M3) are not started.
