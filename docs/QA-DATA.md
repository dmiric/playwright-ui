# QA data and review lifecycle

Date: 4 Dec 2026. Status: **SQLite foundation in UI build 1.63.0-jh.19**.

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
open → acknowledged → fixed → verified
                      ↘ wontfix
```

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

## Coverage

`GET /coverage` reports changed routes with no indexed action and reviews whose
action key no longer exists in any run. The next phase puts this in the UI.

## Limits

- Screenshot diff and affected-journey execution are not in this build yet.
- The action index is written through `POST /runs`; the save command integration
  comes next.
