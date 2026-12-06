# Page review observations

Date: 4 Dec 2026. Status: **implemented in UI builds 1.63.0-jh.18 through 1.63.0-jh.31**.

## In plain terms

Select an action, write what is wrong on that page, and save. The observation
goes to a ledger file and appears in the Reviews tab. The text area clears after
a successful save. The review is attached to the action, not just the test.

![Review drawer and Reviews tab](../m0/screenshot-reviews.png)

## UI

A review drawer sits at the bottom of the preview pane:

- expanded height: 190px; the preview gets the rest;
- minimise button at the right;
- collapsed: one 30px line with an maximise button in the same place;
- draft kept per action;
- `Ctrl+Enter` / `Cmd+Enter` saves;
- after a successful save the text area is empty and the drawer stays open.

The **Reviews** tab next to **Annotations** shows the whole ledger, with open and
resolved entries. **All reviews** in the drawer switches to that tab. Tests and
steps with open observations get a small count badge. The tab has open/fixed/
verified filters and lifecycle buttons: Verify and Wont fix. A review starts as
open; the agent marks it fixed, and you verify it. It also
lists screenshot changes and coverage gaps. Tests under an `automatic` or
`z-automatic` folder are omitted from the tree and from Run all. Screenshot-changed actions get a `Δ`
marker in the Actions tab; the original screenshot is copied into the review
evidence when available.

The drawer and tab use the selected action. The URL comes from the journey
step's `_qa` attachment; a child action inherits the parent step's URL. If no URL
is recorded the entry still saves with an empty URL and the action key remains
the lookup reference.

## Service

Start the local review service from the app directory:

```bash
cd /home/node/work/juniorhub/apps/site
node /home/node/work/playwright-ui/scripts/qa-review-server.mjs \
  --db qa/qa.db --host 0.0.0.0 --port 4310
```

On desktop/localhost the UI calls `http://127.0.0.1:4310`. On an HTTPS phone
origin it calls the same-origin `/qa` path. If `/qa` is not proxied, use the
**Review service URL** field that appears when the service is unavailable, or
set `localStorage['qa.reviewEndpoint']` to the HTTPS service URL.

Endpoints:

- `GET /reviews` — full ledger;
- `POST /reviews` — append observation;
- `PATCH /reviews/:id` — resolve or add an agent note.

The SQLite database is the source of truth; `qa/reviews.json` is an export.

## Ledger

```json
{
  "version": 1,
  "reviews": [
    {
      "id": "2026-12-04-09-22-10-the-heading-needs-a-clearer-next-step",
      "createdAt": "2026-12-04T09:22:10Z",
      "testTitle": "apply-and-confirm.e2e.spec.ts › applies and gets a confirmed seat",
      "stepTitle": "Opens the login page",
      "actionTitle": "Opens the login page",
      "actionKey": "...::Opens the login page::Opens the login page",
      "url": "http://localhost:3100/en/login?...",
      "observation": "The heading needs a clearer next step.",
      "status": "open",
      "resolvedAt": null,
      "agentNote": null
    }
  ]
}
```

The agent should use `qa-review.mjs` (below) or read the SQLite database. Verify
an entry after the agent fixes it.

## Agent CLI

```bash
node scripts/qa-review.mjs --db qa/qa.db --open --markdown
node scripts/qa-review.mjs --db qa/qa.db --fix <id> --note "Changed the heading" --commit abc123
```

The statuses are `open`, `acknowledged`, `fixed`, `verified` and `wontfix`.
The reviewer verifies; the agent fixes.

See [QA-DATA.md](QA-DATA.md) for the schema, evidence, links and coverage.

## Phone HTTPS

The phone page cannot call `http://127.0.0.1:4310`: that is the phone itself, and
an HTTPS page cannot fetch insecure HTTP. Expose the service through the same
Tailscale HTTPS origin, for example by proxying `/qa` to the review service:

```text
https://<host>.<tailnet>.ts.net/qa/reviews  ->  http://<container>:4310/reviews
```

The service accepts both `/reviews` and `/qa/reviews`. When the service is not
reachable, the Reviews tab shows a **Review service URL** field; enter the full
HTTPS service URL and press **Use**.

## Limits

- Reviews are per action; the test tree does not show a review count yet.
- The URL is only as good as the `_qa` attachment in the journey.
- The service and ledger are local development tools; they are not part of a
  production deployment.
- The drawer and tab can be used with the change markers from
  [QA-MARKS.md](QA-MARKS.md), but the two ledgers are separate.
