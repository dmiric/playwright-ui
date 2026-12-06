# Full screen toggle

Date: 6 Dec 2026. Status: **implemented and verified in UI mode**.

The app full screen mode can be entered three ways:

- press `F9`;
- use the full screen button in the snapshot toolbar, immediately after
  "Open snapshot in a new tab";
- click a leaf test in the test list when it has a recorded trace.

The toolbar button uses the `screen-full` icon and switches to `screen-normal`
when active. All three paths toggle the same state. A test without a recorded
trace is only selected; full screen is not entered, because the preview would
show source or an empty page instead of the test.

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

A "Tests" bar sits across the top while full screen is on. Its button exits
full screen and opens the test list, which is the way back to choosing another
test.

Entering full screen also closes the output panel, because the output toggle is
in the hidden sidebar.

`F9` is the app shortcut. `F11` remains the browser's native full screen on
Windows and Linux, and `Ctrl+Cmd+F` on macOS; those hide browser chrome but do
not change the app layout.

## Files

| File | Change |
|---|---|
| `packages/trace-viewer/src/ui/snapshotTab.tsx` | New toolbar button and its icon/title state; full screen frame sizing; `F9` in the title |
| `packages/trace-viewer/src/ui/snapshotTab.css` | Removes the wrapper padding and shadow in full screen |
| `packages/trace-viewer/src/ui/uiModeView.tsx` | Owns the state, handles `F9`, hides the test sidebar via class, shows the return button, passes the state down |
| `packages/trace-viewer/src/ui/uiModeView.css` | Hides the sidebar and resizer while keeping them mounted |
| `packages/trace-viewer/src/ui/uiModeTraceView.tsx` | Forwards the state to the workbench |
| `packages/trace-viewer/src/ui/uiModeTestListView.tsx` | Enters full screen on a test click when the test has a recorded trace |
| `packages/trace-viewer/src/ui/workbench.tsx` | Hides the timeline and the properties split view |
| `packages/web/src/components/treeView.tsx` | Opt-in mouse-click callback, separate from keyboard selection |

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

The check runs the first journey, waits for its trace, clicks the test to enter
full screen, uses the "Show test list" button to return, toggles with `F9`, then
uses the toolbar button. It asserts that the test sidebar, timeline and
properties pane are gone while the actions list and preview remain, and that
the preview frame matches the wrapper's width and height. It then toggles back
and asserts that everything returns with the selection intact.

## Limits

- The mode is not persisted across a page reload.
- The full screen state lives in UI mode only; the HTML report has no toggle.
- Click-to-full-screen needs a recorded trace. A running test or an unrun test
  stays in the normal layout.
- This is one part of M3. Collapsing individual panes and review mode remain.
