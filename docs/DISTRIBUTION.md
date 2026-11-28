# Getting the forked UI into Junior Hub

Status: **implemented in Junior Hub** (28 Nov 2026, commit `ffc5777`). The
sections below are the contract that was built.

The UI fork is only useful to Junior Hub if a forker can clone Junior Hub,
install, and run the UI tests without knowing about a second repository or
building the Playwright monorepo. The sibling-checkout copy used during
development does not do that.

## The constraint

The built `traceViewer/` assets and the `playwright-core` that serves them must
be the same version. The UI speaks a private WebSocket protocol. A mismatched
pair can fail at runtime with no useful error.

Two things therefore have to be pinned together:

1. `@playwright/test` / `playwright-core` in Junior Hub (currently `1.63.0`).
2. The built UI assets (currently from `dmiric/playwright-ui` at `29ffc9d`).

`test-docs.map.json` is generated from the Junior Hub checkout and is not part
of the UI artifact.

## Options

| Option | Fork setup | Upgrade | Repo cost | Main risk |
|---|---|---|---|---|
| Vendor the built assets | `git clone` + `npm ci` | Add a new version directory | 1.7 MB per version | Generated files in git |
| Publish an npm package | `npm ci` fetches it | Bump one version | None | Fork depends on the author's npm account and the package staying published |
| GitHub release tarball | Download at setup | New release | None | Network dependency and another URL to keep alive |
| Git submodule | `git clone --recursive` | Submodule bump | Gitlink only | Forks forget the flag; building needs the full monorepo |
| Sibling checkout | Manual clone and build | Manual | None | Works only on the author's machine |

## Recommendation: vendor the built assets

Commit the exact `traceViewer/` directory under Junior Hub, and let a sync
script copy it over `apps/site/node_modules/playwright-core/lib/vite/traceViewer/`
before `test:e2e:ui` starts.

This is the most stable path for a fork because everything needed is in one
repository:

- no second clone, no Playwright monorepo build, no npm publication;
- works offline after `npm ci`;
- the bytes are exact and checksummed;
- a rollback is a git checkout, or a kept directory if you prefer;
- a fork does not depend on the original author's registry account.

The cost is 1.7 MB of generated assets per pinned Playwright version. Keep only
the versions in use. The source fork and build command remain public, so the
artifact is reproducible.

### Layout

```text
apps/site/vendor/playwright-ui/1.63.0/
  traceViewer/              # uiMode.html, uiMode.<hash>.js, sw.bundle.js, ...
  manifest.json             # playwright version, UI build id, source commit
  SHA256SUMS                # one line per traceViewer file
  LICENSE
  NOTICE
  SOURCE.md                 # fork URL, commit, build command
```

`manifest.json`:

```json
{
  "playwright": "1.63.0",
  "ui": "1.63.0-jh.1",
  "source": "https://github.com/dmiric/playwright-ui",
  "commit": "29ffc9d",
  "files": 19
}
```

The UI build id can move independently of the Playwright version. The
`playwright` field is the compatibility guard.

### Sync script

`scripts/sync-pw-ui.mjs` in Junior Hub, no dependencies:

1. Read the installed `apps/site/node_modules/playwright-core/package.json` and
   compare its version to `manifest.playwright`. Fail with both versions in the
   message if they differ.
2. Verify every file against `SHA256SUMS`.
3. With `--check`, stop here and exit non-zero on a mismatch.
4. Empty the `apps/site/node_modules/playwright-core/lib/vite/traceViewer/`
   directory and copy the vendored `traceViewer/` over it.
5. Run `scripts/build-test-docs.mjs` to regenerate `test-docs.map.json` for this
   checkout.
6. Copy the map next to `uiMode.html`.

Wire it first in `pretest:e2e:ui`:

```json
"pretest:e2e:ui": "node ../../scripts/sync-pw-ui.mjs && cross-env ... node tests/reset-db.mjs"
```

The copy into `node_modules` stays disposable and gitignored. The vendor
directory is the source of truth and is committed.

### Service worker

The trace viewer registers `sw.bundle.js`. A browser that has run an older build
can keep serving it. The sync script should copy a `build-id.txt` next to
`uiMode.html`, and the UI should compare it with the previous build and
unregister the service worker when it changes. Without that, every UI update
needs a hard refresh. The brief already calls this out; do it before rolling the
UI out to other people.

### CI and checks

- `node scripts/sync-pw-ui.mjs --check` on every pull request: fails if the
  vendor directory and the Playwright pin disagree.
- `npm run docs:map --check`: fails on a missing or renamed docs anchor.
- `npm run typecheck`, `npm run lint` as usual.
- Run `npm run test:e2e:ui` manually after a vendor change; UI mode is not a CI
  test.

### Upgrade checklist

In the UI fork:

1. `git fetch --depth 1 upstream refs/tags/v1.64.0:refs/tags/v1.64.0`
2. `git rebase --onto v1.64.0 v1.63.0 develop`
3. `./scripts/build-trace-viewer.sh`
4. Re-run the M0 check; tag the result `ui-v1.64.0-jh.1`.
5. Copy the new `traceViewer/` into Junior Hub under
   `apps/site/vendor/playwright-ui/1.64.0/`.

In Junior Hub:

1. Bump `@playwright/test` to `1.64.0` and run `npm ci`.
2. Add the new vendor directory, manifest and sums. Keep the old directory
   until the new one passes.
3. Run `node scripts/sync-pw-ui.mjs --check`.
4. Run `npm run test:e2e`, then `npm run test:e2e:ui`.
5. Update `TESTING.md` with the new versions and remove the old vendor
   directory.

## Making more UI changes after the first vendor

The vendor directory is a build artifact. The source stays in
`dmiric/playwright-ui`. Make the change there, build, test, then refresh the
snapshot in Junior Hub. Do not edit
`apps/site/vendor/playwright-ui/.../traceViewer/` or the copy under
`node_modules`; the next sync overwrites it and the source diff is lost.

### Local iteration loop

1. Change the UI in the fork.
2. `./scripts/build-trace-viewer.sh`
3. Check the layout and docs panel in the fork's scratch harness (`m0/`).
4. Run the real Junior Hub suite against that build without committing it:

   ```bash
   cd /home/node/work/juniorhub
   PW_UI_SOURCE=/home/node/work/playwright-ui/packages/playwright-core/lib/vite/traceViewer \
     npm run test:e2e:ui
   ```

   `sync-pw-ui.mjs` copies from `PW_UI_SOURCE` for that run instead of the
   vendor directory. The copy into `node_modules` stays disposable.

5. When the change is good, commit and tag the fork as
   `ui-v1.63.0-jh.2` (or the next UI build number).
6. Refresh the snapshot in Junior Hub:

   ```bash
   node scripts/vendor-pw-ui.mjs \
     --source /home/node/work/playwright-ui/packages/playwright-core/lib/vite/traceViewer \
     --ui 1.63.0-jh.2
   ```

   The script copies `traceViewer/`, writes `manifest.json`, `SHA256SUMS` and
   `SOURCE.md`, and keeps `LICENSE`/`NOTICE`.

7. `node scripts/sync-pw-ui.mjs --check`, then `npm run test:e2e` and
   `npm run test:e2e:ui`.
8. Commit the vendor refresh in Junior Hub. The fork commit is referenced by
   the manifest and `SOURCE.md`.

`PW_UI_SOURCE` and `vendor-pw-ui.mjs` are implemented. The packager is
`scripts/package-trace-viewer.sh` in this fork; the current snapshot is
`ui-v1.63.0-jh.1`.

### Versioning

- `manifest.playwright` changes only when `@playwright/test` changes. UI-only
  work keeps it at `1.63.0`.
- `manifest.ui` moves on every UI build: `1.63.0-jh.1`, `1.63.0-jh.2`, and so
  on.
- One directory per Playwright version is enough: overwrite
  `apps/site/vendor/playwright-ui/1.63.0/traceViewer/` and bump `manifest.ui`. Git history
  and the fork tags are the rollback. If you want rollback without git, keep a
  directory per UI build instead; the cost is 1.7 MB each.
- The `--check` hash comparison turns a hand edit in `node_modules` into a
  failed test run rather than a silent version skew.

### Review and conflicts

- Mark the snapshot as generated so review focuses on the manifest, not the
  minified bundles. In Junior Hub's `.gitattributes`:

  ```text
  apps/site/vendor/playwright-ui/** -diff linguist-generated
  ```

- If two branches update the snapshot, resolve by rebuilding from the tagged
  fork commit. Do not merge minified assets by hand.
- Keep the previous snapshot until the new one passes. Switching back is a
  revert of one directory and its manifest.

### If you want one repository

Editing UI code inside Junior Hub would mean a subtree of
`packages/trace-viewer` plus the Vite toolchain and Playwright sources. That
makes Junior Hub heavier and turns every Playwright bump into a merge. The
two-repo split exists to avoid that; keep the UI source in the fork and the
built output in the vendor directory.

The full rebase, conflict and upstream-adoption procedure is in
[UPSTREAM.md](UPSTREAM.md).

## If the project grows

If a second app needs the UI, or Playwright upgrades become frequent, publish
the same `traceViewer/` directory as a small npm package, for example
`@dmiric/playwright-ui@1.63.0-jh.1`, with
`files: ["traceViewer", "manifest.json", "LICENSE", "NOTICE"]`. The sync
script changes its source path from
`vendor/` to `node_modules/@dmiric/playwright-ui/`. The version guard, map
generation and copy step stay the same.

Do not use a git submodule or a sibling checkout for this. Both make a fork
harder to start than the UI is worth.

## Licence

The vendored artifact is Apache-2.0. Keep `LICENSE` and `NOTICE` with it, add a
`SOURCE.md` that points to the fork commit and the exact build command, and do
not present the result as an official Playwright distribution.
