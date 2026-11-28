# Full screen toggle

Date: 28 Nov 2026. Status: **implemented and verified in UI mode**.

The snapshot toolbar has a full screen button immediately after "Open snapshot
in a new tab". It uses the `screen-full` icon, and switches to `screen-normal`
when active.

Turning it on hides:

- the UI mode test sidebar (test tree, filters, testing options, settings);
- the trace timeline at the top of the workbench;
- the properties pane at the bottom (or right, when docked there).

It leaves the actions list and the snapshot preview, which is what a review
needs. Turning it off restores all three areas. The selected test survives both
directions: the test list stays mounted and is hidden with CSS rather than
unmounted, so its selection effect does not clear the trace.

In full screen the snapshot frame also fills the preview area. The wrapper's
padding is removed and the browser frame is given 100% width and height, so
the page reflows to the available space instead of being letterboxed above and
below. Normal mode keeps the fitted frame and its margins.

Entering full screen also closes the output panel, because the output toggle is
in the hidden sidebar.

## Files

| File | Change |
|---|---|
| `packages/trace-viewer/src/ui/snapshotTab.tsx` | New toolbar button and its icon/title state; full screen frame sizing |
| `packages/trace-viewer/src/ui/snapshotTab.css` | Removes the wrapper padding and shadow in full screen |
| `packages/trace-viewer/src/ui/uiModeView.tsx` | Owns the state, hides the test sidebar via class, passes it down |
| `packages/trace-viewer/src/ui/uiModeView.css` | Hides the sidebar and resizer while keeping them mounted |
| `packages/trace-viewer/src/ui/uiModeTraceView.tsx` | Forwards the state to the workbench |
| `packages/trace-viewer/src/ui/workbench.tsx` | Hides the timeline and the properties split view |

The report (`index.tsx`) does not pass `onToggleFullscreen`, so the button is
not shown there. The shared snapshot toolbar is otherwise unchanged.

## Evidence

Full screen: actions and preview only.

![Full screen mode](../m0/screenshot-fullscreen.png)

Restored: test sidebar, timeline and properties pane are back with the same
trace selected.

![Restored layout](../m0/screenshot-fullscreen-restored.png)

## Reproduce

```bash
# Terminal 1: build and start the UI with a journey trace available
./m0/sync-build.sh
cd m0
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers \
  ./node_modules/.bin/playwright test --ui \
  --ui-host=127.0.0.1 --ui-port=8102 --config=playwright.config.ts

# Terminal 2: run the check and refresh both screenshots
cd m0
PLAYWRIGHT_BROWSERS_PATH=$PWD/browsers node fullscreen-check.mjs
```

The check runs the first journey, waits for its trace, toggles full screen,
asserts that the test sidebar, timeline and properties pane are gone while the
actions list and preview remain, and asserts that the preview frame matches the
wrapper's width and height. It then toggles back and asserts that everything
returns with the selection intact.

## Limits

- The mode is not persisted across a page reload.
- The full screen state lives in UI mode only; the HTML report has no toggle.
- This is one part of M3. Collapsing individual panes and review mode remain.
