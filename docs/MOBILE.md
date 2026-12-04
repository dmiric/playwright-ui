# Mobile UI layout

Date: 4 Dec 2026. Status: **implemented in UI build 1.63.0-jh.26**.

## In plain terms

On a narrow screen the test list, the Actions panel and the bottom properties
panel all start hidden. Each has its own show button; each panel has a hide
button. The trace uses the full width.

The Workbench timeline is not rendered below 700px. It is removed from the
layout, not just covered with CSS.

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
- The sidebars remain resizable on wider screens.

## Requirement

The phone must open the UI over **HTTPS**. The trace viewer uses a service worker,
which browsers only allow on HTTPS or localhost. The Tailscale Serve URL is the
supported phone entry point:

```text
https://dmiric-desktop.tail39a444.ts.net/
```
