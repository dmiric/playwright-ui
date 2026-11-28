# Playwright test UI fork — brief for the new project

Status: **proposal, not started** (28 Nov 2026). Copy this file into the new project
and work from it. It is self-contained: everything the fork project needs to know about
Junior Hub is in the appendices.

## In plain terms

Playwright's test UI shows the test tree, the browser, and the trace, but it has no
place for our documentation and its panes cannot be collapsed. We fork
`packages/trace-viewer` from the Playwright repository, add a Documentation tab and
collapsible panes, and ship the built UI into Junior Hub by copying it over the stock
assets. Tests keep running through the stock `@playwright/test` runner, so nothing about
how we test changes; only the screen we look at during a review changes.

## 1. Goal

Three changes to the UI, one integration:

1. **Review layout.** Collapse and expand the four areas (test tree, actions/trace,
   trace workbench tabs, bottom detail pane) and remember the layout per browser. A
   "review mode" that hides run controls and gives the trace the whole width.
2. **Documentation tab.** For the selected test, and for the selected `test.step`, show
   the documentation section that describes it, including that document's `Status:`
   line. A step with no mapped section falls back to the test-level mapping, then to a
   "no documentation yet" state that names the spec file so the gap is visible.
3. **Integration.** Junior Hub runs `npm run test:e2e:ui` and gets this UI on port 8101,
   local and on the phone, with the docs map current for the checkout.

Non-goals: reimplementing the runner or the trace parsing, a hosted multi-user service,
authentication, changing what the tests assert.

## 2. What you are forking (verified against 1.63.0)

| Thing | Where |
|---|---|
| The UI you are changing | `microsoft/playwright` → `packages/trace-viewer`; entry `src/uiMode.tsx`, HTML shell `uiMode.html`, Vite config `vite.config.ts` |
| The tab components | `packages/trace-viewer/src/ui/` — `sourceTab.tsx`, `annotationsTab.tsx`, `attachmentsTab.tsx`, `consoleTab.tsx`, `networkTab.tsx`, `errorsTab.tsx`, `logTab.tsx`, `callTab.tsx`, `metadataView.tsx`, plus `testUtils.ts` |
| The test server (not forked) | `packages/playwright/src/runner/testServer.ts`; it serves `/` → `/trace/uiMode.html?ws=<token>` and drives the UI over a private WebSocket protocol |
| The shipped build | `node_modules/playwright-core/lib/vite/traceViewer/` — 16 files, 1.7 MB, hashed names such as `uiMode.CU5KtEkS.js` |
| Licence | Apache-2.0; keep the `NOTICE` file and do not present the result as Playwright |

Facts that shape the design:

- There is no plugin API, no theme hook and no config key for the UI. Forking is the
  only supported route to a new panel.
- The UI has no filesystem access. It runs in the browser and can only `fetch` from its
  own origin — the test server. Anything it displays has to be served next to it.
- The workbench tabs are shared with the HTML report (`playwright-report`), so a new tab
  will appear in both. Keep it null-safe when no docs map is present.
- The page sends no `X-Frame-Options`; wrapping it in an iframe is possible but not
  needed for this brief.
- Node 24 and npm 11 are fine for the monorepo build.

## 3. Decisions

**D1 — Fork the monorepo, change only the UI package.** Clone `microsoft/playwright` at
tag `v1.63.0`, work on `packages/trace-viewer` only, and record the diff as a list of
touched files (`src/uiMode.tsx`, `src/ui/docsTab.tsx`, `src/ui/workbench.tsx` if the tab
strip lives there, a CSS file). Do not fork the runner: the test server, the protocol
and `@playwright/test` stay stock. The payoff is that a Playwright upgrade is a rebase of
a few files, not a merge of the runner.

**D2 — Ship the UI as assets plus one JSON file.** The fork builds
`packages/trace-viewer`; Junior Hub copies the build output over
`node_modules/playwright-core/lib/vite/traceViewer/` before `test:e2e:ui` runs, together
with `test-docs.map.json`. The forked UI fetches `./test-docs.map.json` from its own
origin. No package overrides, no proxy, no server patch, no version skew in the runner.

Alternatives, and why not:

| Option | Why not |
|---|---|
| `npm overrides` pointing at packed fork tarballs | Drags the whole fork package set into Junior Hub and pins the runner version too; buys nothing until the server has to change |
| Sidecar proxy in front of `:8101` | Must forward HTTP and the WebSocket token correctly, adds a process to keep alive; only needed if docs cannot sit next to the assets |
| Patch the built bundle with `patch-package` | Hashed filenames and minified React; breaks on every release with no failing test to tell you |

The one contract to keep is a single file: `test-docs.map.json` next to `uiMode.html`.

**D3 — Documentation links live in the specs.** A `@docs` comment above a test or a
step names the document and heading. A generator in Junior Hub resolves it, slices the
section text out of the Markdown, and writes the map. Tests stay the source of truth for
"what is described"; the docs index is not edited by hand for this.

**D4 — Layout state in `localStorage`.** Collapse toggles and review mode persist per
browser under one key, with a reset in the settings panel. No server-side state.

**D5 — Identity.** Window title "Junior Hub test UI"; keep the licence notice. Do not use
the Playwright name or logo in product copy; the fork is ours to run, not to ship as a
product.

## 4. The docs map

Comment convention, in `apps/site/tests/e2e/**/*.spec.ts`:

```ts
// @docs docs/MENTOR-SYSTEM.md#publication-rules
test('a mentor cannot publish a project without a category', async ({ page }) => {
  // @docs docs/TAXONOMY.md#publish-flag
  await test.step('opens the publication panel', async () => { ... })
})
```

Generator: `scripts/build-test-docs.mjs` in Junior Hub, no dependencies.

1. Walk `apps/site/tests/e2e/**/*.spec.ts` in file order.
2. Remember the nearest preceding `@docs` comment; attach it to the next `test(` or
   `test.step(` call (a step comment overrides the test comment for that step).
3. Load the target Markdown, find the heading whose slug matches the anchor, slice from
   that heading to the next heading of the same or higher level, and read the document's
   `Status:` line.
4. Emit the map; fail with the file and line when an anchor does not exist, so a renamed
   heading cannot silently break a link.

```json
{
  "generated": "2026-11-28T11:00:00Z",
  "docs": {
    "docs/MENTOR-SYSTEM.md": { "title": "Mentor system", "status": "implemented locally (28 Nov 2026)" }
  },
  "tests": {
    "mentor/onboarding.e2e.spec.ts::mentor submits the onboarding form": {
      "doc": "docs/MENTOR-SYSTEM.md",
      "anchor": "onboarding-flow",
      "heading": "Onboarding flow",
      "section": "## Onboarding flow\n\n…",
      "steps": {
        "fills the form": { "doc": "docs/MENTOR-SYSTEM.md", "anchor": "onboarding-form", "heading": "Onboarding form", "section": "## Onboarding form\n\n…" }
      }
    }
  }
}
```

Rendering in the panel: the section text as preformatted text with the heading, the
document path and the `Status:` line in a header. No Markdown parser in v1 — the section
is already the readable unit, and adding a renderer is a later decision.

## 5. Milestones

| # | Deliverable | Acceptance | Effort |
|---|---|---|---|
| M0 | Fork builds: clone at `v1.63.0`, `npm ci`, `packages/trace-viewer` build, copy output over a scratch `playwright-core`, run `--ui` | The stock UI loads from the fork build; a screenshot matches the stock one | 1–2 d |
| M1 | Generator + convention in Junior Hub, `@docs` on every spec, `--check` mode | `npm run docs:map` writes the map; `--check` exits non-zero on a missing anchor; every spec file has at least one mapping | 0.5–1 d |
| M2 | Documentation tab: fetch the map, resolve by file + test title, show section and status; step selection follows | Selecting a step updates the panel; an unmapped test shows the gap state naming the spec file | 2–3 d |
| M3 | Collapsible panes + review mode, persisted | Each pane collapses from a control that is reachable by keyboard; layout survives reload; reset works | 1–2 d |
| M4 | Junior Hub integration: build → copy assets + map → `test:e2e:ui` on 8101, local and phone | `npm run test:e2e:ui` serves the forked UI on 8101; `curl` from the tailnet returns 200; stock `test:e2e` untouched | 1 d |
| M5 | Optional: step anchors generated from the test tree instead of hand-written comments | Every step in the tree has a mapped section or an explicit gap | 1–2 d |

Total: roughly one focused week. M0 is the risk; everything else is ordinary React work
in a codebase you now control.

## 6. Integrating into Junior Hub

In the fork:

```bash
git clone --depth 1 --branch v1.63.0 https://github.com/microsoft/playwright.git
cd playwright && npm ci
npm --prefix packages/trace-viewer run build      # confirm the exact script in that package.json
```

In Junior Hub (`apps/site`), a script `scripts/sync-pw-ui.mjs`:

1. empties `apps/site/node_modules/playwright-core/lib/vite/traceViewer/`;
2. copies the fork build output there, preserving `uiMode.html`, `sw.bundle.js`, assets;
3. runs `node scripts/build-test-docs.mjs` to refresh `test-docs.map.json`;
4. copies that map next to `uiMode.html`.

Wire it as `pretest:e2e:ui` so the UI is never stale. Two gotchas:

- **Service worker.** The trace viewer registers `sw.bundle.js`. A browser that has run
  the old UI can keep serving the old bundle; the sync script should bump a version query
  or the UI should `registration.unregister()` on load when the build id changes.
- **`npm ci` wipes it.** Copying into `node_modules` is deliberate and disposable; the
  `pretest:e2e:ui` hook is what makes it repeatable. Do not commit the copy.

## 7. Constraints and risks

- **Pin the version.** The UI reads a private WebSocket protocol. `v1.63.0` is the
  Junior Hub pin today (`apps/site/node_modules/@playwright/test/package.json`). The fork
  must state the pin and the rebase story, and M0 must be re-run on each bump.
- **Keep the diff small and named.** New files plus small edits to `uiMode.tsx` and the
  tab strip. No reformatting, no dependency additions in v1.
- **Do not touch `--ui-host`/`--ui-port`.** Junior Hub depends on 8101 being served on
  `0.0.0.0`; the phone path is `http://100.104.28.9:8101/`.
- **No authentication.** The UI can run tests. Tailnet only, never published wider.
- **Docs stay in Junior Hub.** The fork holds the panel, not the documentation. The
  generator and the `@docs` comments belong to the repo whose tests they describe.
- **Build cost.** The monorepo `npm ci` is heavy (several GB, minutes); budget it in CI
  and cache `node_modules` between runs.

## 8. Definition of done

Fork project: pinned tag, documented file list, `npm run build` reproducible, screenshots
of the collapsible layout and the docs panel, README that names the sync contract.

Junior Hub: `npm run docs:map --check` green in CI, `npm run typecheck`, `npm run lint`,
`npm run verify:alpha1`, site and report restarted, [TESTING.md](TESTING.md) updated with
the fork and the rebuild step, commit on `develop`, pushed.

## Appendix A — Junior Hub facts

| Fact | Value |
|---|---|
| Tests | 23 spec files, 54 `test()` calls under `apps/site/tests/e2e/` (`public/`, `junior/`, `mentor/`, `admin/`, `sponsor/`, `journeys/`) |
| UI command | `npm run test:e2e:ui` from the repo root — resets and seeds `juniorhub_e2e`, dev server on 3100, UI on 8101 |
| Report | `npm run test:e2e:report` serves `apps/site/playwright-report` on 9323 |
| Manual checklist | `manual-tests/` → bundled to `apps/site/public/qa.html`; its `data.js` already maps cases to spec titles in a `spec` field |
| Docs | 47 files in `docs/`, index at `docs/README.md`, every spec opens with `Status:` on line 3 |
| Existing test→doc link | None. The closest thing is the `spec` field in `manual-tests/data.js` (case → Playwright title) |
| Ports | 3000 site, 8101 UI mode, 9323 report, 8099 model sheet; 8100–8199 forwarded to the phone |
| Git | work on `develop`, commit and push before the turn ends, `main` untouched |

## Appendix B — prompt for the new project

> Read this brief first. We are forking `microsoft/playwright` at tag `v1.63.0` to own the
> test UI at `packages/trace-viewer`. Build it, change the UI, and hand the built assets
> back to the Junior Hub repo at `/home/node/work/juniorhub`, which copies them over
> `node_modules/playwright-core/lib/vite/traceViewer/` before `npm run test:e2e:ui`
> starts.
>
> Do M0 first: clone the tag, `npm ci`, build the trace-viewer package, copy the output
> over a scratch copy of `playwright-core`, and show that the stock UI loads from our
> build. Report the exact build command and output paths before touching any source.
>
> Then add, in this order: a Documentation tab that reads `test-docs.map.json` from its
> own origin and shows the mapped section plus that document's `Status:` line, resolving
> the selected test and step; collapse controls for the four panes with the layout in
> `localStorage`; a review mode that hides run controls. Keep the runner, the WebSocket
> protocol, `--ui-host` and `--ui-port` untouched. Keep the diff to named files and list
> them in the README.
>
> Do not start a Junior Hub change until M0 is demonstrably working: the first Junior Hub
> edit is the `@docs` comments and the map generator, and the two repos are joined only by
> `test-docs.map.json` and the copied assets.
