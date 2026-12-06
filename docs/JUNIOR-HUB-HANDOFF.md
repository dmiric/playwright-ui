# Handoff to the Junior Hub session

Date: 6 Dec 2026.

This session only owns and publishes the UI fork. The Junior Hub worktree was
not changed here. Apply the update below in a Junior Hub session.

## Release

| | |
|---|---|
| UI tag | `ui-v1.63.0-jh.31` |
| UI commit | `46e7fe093bf6215d86e05bb22646259d902a8022` |
| Playwright | `1.63.0` |
| Artifact | `dist/playwright-ui/1.63.0/` |
| Current Junior Hub vendor | `1.63.0-jh.29` (check `apps/site/vendor/playwright-ui/1.63.0/manifest.json`) |

jh.31 adds `F9` for the app full screen and opens full screen when a test with a
recorded trace is clicked. The full screen view now has a test-list button to
return. See [M3-FULLSCREEN.md](M3-FULLSCREEN.md).

## Update steps

```bash
cd /home/node/work/juniorhub

# 1. If the old worktree still has uncommitted test/vendor edits from the UI
#    session, decide whether to keep them before refreshing the vendor tree.
git status --short

# 2. Refresh the vendor snapshot from the UI fork artifact.
npm run vendor:pw-ui -- \
  --source /home/node/work/playwright-ui/dist/playwright-ui/1.63.0

# 3. Check the runner pin and checksums.
npm run check:pw-ui

# 4. Run the app tests, then UI mode.
npm run test:e2e
npm run test:e2e:ui
```

If the artifact directory is missing, rebuild it in the UI fork:

```bash
cd /home/node/work/playwright-ui
git fetch --tags
git checkout ui-v1.63.0-jh.31
./scripts/package-trace-viewer.sh
```

Then run the four Junior Hub commands above.

Commit only the vendor change:

```bash
cd /home/node/work/juniorhub
git add apps/site/vendor/playwright-ui/1.63.0
git commit -m "chore(ui): update vendored Playwright UI to jh.31"
git push origin develop
```

## Saved runs

The saved-run command runs the tagged tests and writes both the report and the
resources:

```bash
cd /home/node/work/juniorhub/apps/site
node /home/node/work/playwright-ui/scripts/save-ui-run.mjs --grep @journey --qa-db qa/qa.db
```

It needs the UI fork at `/home/node/work/playwright-ui` and the local Playwright
binary in `apps/site/node_modules/.bin`. The script copies both
`ui-saved-run.jsonl` and `ui-saved-tree.jsonl` into the installed trace viewer.

The normal `npm run test:e2e:ui` deletes and replaces that installed directory.
Preserve both preload files in `scripts/sync-pw-ui.mjs`:

```js
const preloadFiles = ['ui-saved-run.jsonl', 'ui-saved-tree.jsonl', 'ui-qa-changes.json'];
const saved = new Map(preloadFiles.map(name => {
  const file = path.join(target, name);
  return [name, fs.existsSync(file) ? fs.readFileSync(file) : undefined];
}));
fs.rmSync(target, { recursive: true, force: true });
fs.cpSync(path.join(sourceDir, 'traceViewer'), target, { recursive: true });
for (const [name, content] of saved) {
  if (content)
    fs.writeFileSync(path.join(target, name), content);
}
```

Then the order is:

```bash
cd /home/node/work/juniorhub/apps/site
node /home/node/work/playwright-ui/scripts/save-ui-run.mjs --grep @journey
cd /home/node/work/juniorhub
npm run test:e2e:ui
```

Open `http://127.0.0.1:8101/`; the saved tagged tests and statuses appear
immediately, then the full live tree loads. If the sync is not changed, start UI
mode without it and run the save afterwards, then reload the page.

## QA change markers

The site-changing agent appends with `scripts/qa-change.mjs --db qa/qa.db`;
the CLI exports `apps/site/qa/changes.json`, which the tool copies to
`ui-qa-changes.json`. Each journey step should also attach its page URL:

```ts
await step.attach('_qa', {
  body: JSON.stringify({ url: page.url(), step: step.title, actionId: 'stable-action-id' }),
  contentType: 'application/json',
});
```

The normal UI asset sync must preserve three preload files:
`ui-saved-run.jsonl`, `ui-saved-tree.jsonl` and `ui-qa-changes.json`. Extend the
preservation map in `scripts/sync-pw-ui.mjs` to include all three.

See [QA-MARKS.md](QA-MARKS.md) and [QA-DATA.md](QA-DATA.md) for the CLI, schema, affected journeys and diff rules.

## Review observations

The preview drawer writes observations to a local review ledger. Start the
service from the app directory:

```bash
cd /home/node/work/juniorhub/apps/site
node /home/node/work/playwright-ui/scripts/qa-review-server.mjs \
  --file qa/reviews.json --port 4310
```

The UI defaults to `http://127.0.0.1:4310`. The service is local and has no
authentication. The agent uses `qa-review.mjs` or the SQLite database; resolving
an entry uses `PATCH /reviews/:id`. Reviews auto-link to matching changes and a
later change reopens a verified review.

The review UI uses the `_qa` step attachment for the page URL. It also works
without a URL; the action key remains. Add an optional stable `actionId` to the
`_qa` body; the normal screenshot is hashed automatically for visual diff.

## Full-page screenshots

The per-step `attachScreenshot` helper currently uses `page.screenshot()`, which
is a 1280×720 viewport image. The final `attachFullPage` helper produces the
whole page. If every action's copy button should give a whole page, change
`apps/site/tests/e2e/attachments.ts`:

```diff
-    body: await page.screenshot(),
+    body: await page.screenshot({ fullPage: true }),
```

`attachScreenshot` keeps the attachment name `screenshot`, so this changes the
image content without changing the existing trace layout. The final
`attachFullPage` step can stay.


The copy button works on any image attachment. For a full-page image, attach it
inside a test step:

```ts
await test.step('captures the full page', async step => {
  await step.attach('full-page', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
});
```

If `apps/site/tests/e2e/attachments.ts` does not have both helpers, add the
`attachScreenshot` and `attachFullPage` functions there. The vendor refresh
overwrites the vendor directory, not the test helpers.

Clipboard writes work on `http://localhost:8101` or HTTPS. The tailnet HTTP URL
downloads the PNG instead.

## What the next UI session should do

- Build, package and push this repository only.
- Give the next handoff with the new tag, commit, artifact path and the commands
  above.
- Do not edit Junior Hub from the UI session.
