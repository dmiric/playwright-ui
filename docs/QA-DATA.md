# QA data and review lifecycle

Date: 4 Dec 2026. Status: **complete QA data/CLI overhaul in UI build 1.63.0-jh.23**.

## In plain terms

Changes, reviews and the action index live in one SQLite database instead of
separate JSON files. JSON files are still exported for the UI preload and for
easy reading.

Default database: `qa/qa.db` in the app directory. It uses WAL mode.

## Tables

- `changes` — append-only change ledger.
- `reviews` — action-scoped observations with status, severity, agent note,
  commit and evidence.
- `review_events` — status transitions.
- `runs` — saved runs.
- `actions` — per-run action/URL index used for coverage and diff checks.

The old `qa/changes.json` and `qa/reviews.json` are migrated into the database
when it is created. Export files are rewritten after writes.

## Review lifecycle

```text
open → fixed → verified
           ↘ wontfix
```

`acknowledged` still exists in the database for a future multi-reviewer/triage
flow, but the single-reviewer UI does not use it.

- `fixed` means the agent says it changed the page.
- `verified` means the reviewer checked it.
- `wontfix` retires an entry.
- `resolvedAt` is set at `verified` or `wontfix`; `verifiedAt` only at `verified`.

## Service

```bash
cd /home/node/work/juniorhub/apps/site
node /home/node/work/playwright-ui/scripts/qa-review-server.mjs \
  --db qa/qa.db --port 4310
```

Endpoints:

- `GET/POST /reviews`, `PATCH /reviews/:id`
- `GET/POST /changes`, `PATCH /changes/:id`
- `GET /coverage`
- `GET /actions`
- `POST /runs`

The service is local and has no authentication.

## Agent CLI

```bash
# Open queue as Markdown
node scripts/qa-review.mjs --db qa/qa.db --open --markdown

# Acknowledge, fix, verify or retire
node scripts/qa-review.mjs --db qa/qa.db --fix <id> \
  --note "Changed the heading" --commit abc123
node scripts/qa-review.mjs --db qa/qa.db --verify <id>
```

The reviewer uses the UI to verify. The agent uses `--fix` and leaves a note and
commit. A fix is not complete until the reviewer verifies it.

## Change links and evidence

A new review is linked to the newest matching change by route, action or test.
When a later change matches an existing review, that review is reopened and its
verification timestamp is cleared. The review keeps its evidence and agent note
history.

Evidence is stored as JSON on the review: trace URI, action call id, step title,
attachment names and the screenshot image. If the screenshot path is readable,
the service copies it to `qa/reviews/<review-id>.png`; the path is in
`evidence.imagePath`.

## Coverage

`GET /coverage` reports changed routes with no indexed action and reviews whose
action key no longer exists in any run. The Reviews tab shows both under
*Changes without journey coverage* and *Reviews whose action is gone*. Open
review counts appear on tests and action steps; the tab has status filters and
Acknowledge/Verify/Wont-fix controls.

The save command now indexes saved-run steps and `_qa` URLs into the `actions`
table (`save-ui-run.mjs --qa-db qa/qa.db`). It also hashes the image attachment
that precedes a step's `_qa` record. Coverage therefore uses actual saved runs
rather than manifest guesses.

## Affected journeys

```bash
node scripts/qa-affected.mjs --db qa/qa.db
node scripts/qa-affected.mjs --db qa/qa.db --command
node scripts/qa-affected.mjs --db qa/qa.db --json
node scripts/qa-affected.mjs --db qa/qa.db --run
```

The command maps open changes to indexed actions by route, test or action, lists
uncovered routes, prints a `playwright test --grep` command, or runs it with
`--run`.

## Screenshot changes

`qa-diff.mjs` compares the latest two screenshot hashes per action. The Reviews
tab shows them under *Screenshot changes*.

```bash
node scripts/qa-diff.mjs --db qa/qa.db
```

A hash is only available when the step has an image attachment before its `_qa`
record. The normal `attachScreenshot` + `_qa` order satisfies this. Changed
actions show a `Δ` marker in the Actions tab and in the Reviews tab screenshot
section.

## Stable action ids

The `_qa` body may include `actionId`. When present it becomes the final part of
the action key and the review reference; otherwise the step title is used.

## Limits

- Screenshot diff and affected-journey execution are not in this build yet.
- The action index is written through `POST /runs`; the save command integration
  comes next.
