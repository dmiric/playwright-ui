# Updating Playwright without losing the UI changes

Status: maintenance guide (28 Nov 2026).

The fork is a small patch series on top of a Playwright tag. Updating Playwright
means rebasing that series onto the next tag, rebuilding, and refreshing the
vendor snapshot in Junior Hub. It does not mean merging the Playwright runner
into Junior Hub.

## The model

```text
v1.63.0 tag
  + fork setup, docs, test site, journeys
  + Documentation tab
  + full screen toggle
  + preview fill
  + action title wrapping
= develop
```

- Upstream tags are the base. `develop` is the base plus our commits.
- Keep each UI change in its own commit so an obsolete one can be dropped.
- Never merge `upstream` into `develop`. Rebase onto the new tag.
- The files we expect to touch are listed in [FORK.md](../FORK.md). New files
  (`docsTab.tsx`, `testDocs.ts`) are the easy part; the edits to
  `workbench.tsx`, `snapshotTab.tsx` and `uiModeView.tsx` are where conflicts
  happen.

## Before the upgrade

Junior Hub stays on the old Playwright version until the fork has a build for
the new one. The UI and `playwright-core` must match; do not bump
`@playwright/test` first and hope the old assets work.

## Upgrade steps

```bash
cd /home/node/work/playwright-ui

# 1. Fetch the new tag shallowly. The clone is shallow.
git fetch --depth 1 upstream refs/tags/v1.64.0:refs/tags/v1.64.0

# 2. See what upstream changed in the package we own.
git log --oneline v1.63.0..v1.64.0 -- packages/trace-viewer
git diff --stat v1.63.0..v1.64.0 -- packages/trace-viewer

# 3. Keep the old branch for comparison and rollback.
git branch backup/develop-v1.63 develop
git switch -c upgrade/v1.64.0 develop

# 4. Replay our commits after the new tag.
git rebase --onto v1.64.0 v1.63.0

# 5. Dependencies may have changed with the tag. Reinstall before building.
npm ci --cache .npm-cache
./scripts/build-trace-viewer.sh

# 6. Check how the patches changed, not just that the rebase finished.
git range-diff v1.63.0..backup/develop-v1.63 v1.64.0..upgrade/v1.64.0
```

Then run the M0 check from [M0-VERIFICATION.md](M0-VERIFICATION.md) with a
scratch runner at the new version. The stock UI must load from the rebuilt
package before porting the product changes. If it does not, upstream changed
the protocol or the asset layout; stop there.

After the UI checks and the Junior Hub journey pass, merge or fast-forward
`upgrade/v1.64.0` into `develop`, tag it `ui-v1.64.0-jh.1`, and refresh the
vendor snapshot.

## Conflicts

| File | What to expect |
|---|---|
| `packages/trace-viewer/src/ui/docsTab.tsx` | New file; usually applies cleanly |
| `packages/trace-viewer/src/ui/testDocs.ts` | New file; usually applies cleanly |
| `packages/trace-viewer/src/ui/workbench.tsx` | Tab registration and props; port the Docs tab into the new tab API |
| `packages/trace-viewer/src/ui/snapshotTab.tsx` | Toolbar button and full screen frame sizing; re-add beside the popout button |
| `packages/trace-viewer/src/ui/uiModeView.tsx` | Full screen state and test sidebar hiding; re-apply to the new layout |
| `packages/trace-viewer/src/ui/actionList.css` | Wrapping rules; keep upstream layout changes and add the wrap rules |
| `packages/trace-viewer/src/ui/snapshotTab.css` | Full screen padding/shadow; re-check the wrapper class names |

Resolve by taking upstream's structure first and re-applying our small
addition. Do not keep a whole upstream file just because it conflicted; that
throws away the upstream fix. When a commit becomes empty, drop it with
`git rebase --skip`.

## If upstream adopts the change

Playwright has no UI plugin API, so the Documentation tab is likely to stay
fork-only. The full screen button and the action-title wrapping are generic
enough that upstream may add something similar.

If upstream merges our change, or ships an equivalent:

1. Drop the local commit from the series (`git rebase -i`, or skip it during
   the next rebase).
2. Keep the product-specific pieces only.
3. Rebuild and refresh the vendor snapshot.

The rebase gets easier each time the fork gets smaller. Prefer upstream's
version when it covers the same intent, even if the implementation differs.

## What "in sync" means

There is no continuous merge. The fork adopts a tag deliberately:

- `v1.63.0` is the current base.
- `develop` carries the delta.
- `manifest.playwright` in Junior Hub names the tag.
- `manifest.ui` names the UI build (`1.63.0-jh.1`, `1.63.0-jh.2`, ...).

If the manifest and the installed `playwright-core` disagree, the sync script
fails before the UI starts. That is the version guard, not a sync process.

## Junior Hub side

Bump these together:

1. `@playwright/test` in `apps/site` to the new exact version.
2. `npm ci`.
3. The vendor snapshot and its manifest to the new Playwright version and UI
   build id.
4. `node scripts/sync-pw-ui.mjs --check`.
5. `npm run test:e2e`, then `npm run test:e2e:ui`.

Keep the previous vendor directory until the new one passes, then remove it.
The old tag remains in the fork for rollback.

## Automating the reminder

A scheduled job or a small workflow can run:

```bash
git ls-remote --tags https://github.com/microsoft/playwright.git 'refs/tags/v*'
```

and compare the newest tag with the pin in Junior Hub. Dependabot can bump
`@playwright/test`, but do not auto-merge it: the UI must be rebuilt and the
vendor snapshot refreshed in the same change.

## Shallow clone notes

The clone is shallow at the pinned tag. `git rebase --onto new-tag old-tag`
works because both tags are present. If you need the full history for
`range-diff` across many releases, run `git fetch --unshallow upstream`; it is
a large download and not needed for a normal tag bump.
