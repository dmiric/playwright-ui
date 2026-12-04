# QA change markers

Date: 3 Dec 2026. Status: **implemented in UI build 1.63.0-jh.19**.

## In plain terms

A site-changing agent writes a small JSON file describing the pages it touched.
The saved run records the URL of each journey step. The UI compares them and
marks affected tests and steps, then remembers what you opened.

![QA marker in the test tree and Actions tab](../m0/screenshot-qa.png)

## Agent ledger

The agent appends to `apps/site/qa/changes.json` with the CLI. It does not
rewrite the file.

```bash
cd /home/node/work/juniorhub/apps/site
node /home/node/work/playwright-ui/scripts/qa-change.mjs \
  --db qa/qa.db --summary "Contact page headline changed" \
  --route "/contact.html"

node /home/node/work/playwright-ui/scripts/qa-change.mjs \
  --db qa/qa.db --summary "Payout confirmation copy changed" \
  --test "run-cohort-and-payout.e2e.spec.ts::runs the cohort and requests the payout" \
  --action "Requests the payout"
```

The command appends to SQLite, keeps older entries, exports `qa/changes.json`
for the UI preload, and prints the new id:

```json
{
  "version": 1,
  "updatedAt": "2026-12-04T09:00:00Z",
  "changes": [
    {
      "id": "2026-12-04-payout-confirmation-copy-changed",
      "createdAt": "2026-12-04T09:00:00Z",
      "summary": "Payout confirmation copy changed",
      "routes": [],
      "tests": ["run-cohort-and-payout.e2e.spec.ts::runs the cohort and requests the payout"],
      "actions": ["Requests the payout"],
      "resolvedAt": null
    }
  ]
}
```

Useful commands:

```bash
# Show unresolved entries
node /home/node/work/playwright-ui/scripts/qa-change.mjs --db qa/qa.db --list

# Retire an entry after review
node /home/node/work/playwright-ui/scripts/qa-change.mjs --db qa/qa.db --resolve <id>

# Preview without writing
node /home/node/work/playwright-ui/scripts/qa-change.mjs --db qa/qa.db --summary "..." --route "..." --dry-run
```

- `routes` match the URL each journey step visited.
- `tests` and `actions` are explicit overrides.
- Each entry has its own `createdAt`; a newer change on the same route makes an
  opened item orange again. Older changes do not re-flag an item you already
  opened after them.
- `resolvedAt` removes an entry from the active marks.

`save-ui-run.mjs` copies the ledger to the installed trace viewer as
`ui-qa-changes.json`. The file is optional; without it only new tests/steps are
marked.

## Page evidence

Add a hidden attachment to each journey step:

```ts
await step.attach('_qa', {
  body: JSON.stringify({ url: page.url(), step: step.title, actionId: 'stable-action-id' }),
  contentType: 'application/json',
});
```

Attachments whose name starts with `_` are already hidden from the Attachments
tab. The index uses the URL and step title to match the manifest. `actionId` is
optional but makes review keys stable when a step title changes. The screenshot
attached before `_qa` is hashed for visual diff detection; the normal
`attachScreenshot` helper already attaches it first.

## Marks

- Test tree: orange `!` for a page change, orange `+` for a new test.
- Actions tab: the existing disclosure caret turns orange for a changed step.
  New and changed steps use the same caret; child protocol actions inherit the
  caret marker from their step.
- Opening a test or step dims the marker (the caret becomes translucent). The
  state is kept in `localStorage` under `qa.opened`.
- New tests and steps are detected by comparing the current saved index with the
  last index in `localStorage` under `qa.index`.

## Match rules

- Route patterns support `:param` and `*`; the locale prefix is optional.
- A test is updated when any of its step URLs match a changed route, or it is
  named explicitly.
- A step is updated by its URL or an explicit `actions` entry.
- Test keys normalize away the `tests/e2e/` prefix. Step keys use the test title
  and step title, because the trace model prefixes the test title with its file.

## Limits

- The marker covers test steps. Low-level protocol actions inherit the step
  marker; there is no separate change manifest for each click.
- Review state is per browser. A shared endpoint can replace the
  `localStorage` functions in `qa.ts` later.
- The manifest must be written by the agent; the tool does not infer routes from
  the git diff.
