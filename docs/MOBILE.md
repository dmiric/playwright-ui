# Mobile UI layout

Date: 4 Dec 2026. Status: **implemented in UI build 1.63.0-jh.29**.

## In plain terms

On a narrow screen the test list, the Actions panel and the bottom properties
panel all start hidden. Each has its own show button; each panel has a hide
button. The trace uses the full width.

The Workbench timeline is not rendered below 700px. It is removed from the
layout, not just covered with CSS. The page preview fills the remaining width
and height. The Review drawer starts collapsed and opens when its bar is tapped.
The Review bar and the bottom Reviews tab are separate vertical rows. The
snapshot toolbar starts hidden on narrow screens and can be shown from the
chevron at the top-right.

![Mobile layout](../m0/screenshot-mobile.png)

## Behaviour

- Breakpoint: `700px`.
- Narrow screen: test list, Actions and bottom panel collapsed by default.
- Desktop: all expanded by default.
- Show test list button at the top-left of the main pane.
- Show Actions button beside it.
- Show bottom panel button at the bottom-right of the preview.
- Hide buttons in each open panel's toolbar.
- Timeline hidden on narrow screens.
- Snapshot fills the available width and height.
- Snapshot toolbar hidden by default; chevron at top-right shows it.
- Review drawer collapsed by default; tapping its bar opens it.
- Bottom properties panel contains only Reviews on narrow screens.
- Left-side collapse buttons are 38px touch targets on narrow screens.
- The sidebars remain resizable on wider screens.

## Requirement

The phone must open the UI over **HTTPS**. The trace viewer uses a service worker,
which browsers only allow on HTTPS or localhost. The Tailscale Serve URL is the
supported phone entry point:

```text
https://dmiric-desktop.tail39a444.ts.net/
```
