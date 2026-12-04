# Mobile UI layout

Date: 4 Dec 2026. Status: **implemented in UI build 1.63.0-jh.25**.

## In plain terms

On a narrow screen the test list starts hidden so the trace uses the whole
width. A small sidebar button at the top-left opens it again; the sidebar
toolbar has a hide button.

The Workbench timeline is not rendered below 700px. It is removed from the
layout, not just covered with CSS.

![Mobile layout](../m0/screenshot-mobile.png)

## Behaviour

- Breakpoint: `700px`.
- Narrow screen: test list collapsed by default.
- Desktop: test list expanded by default.
- Show test list button at the top-left of the main pane when collapsed.
- Hide test list button in the sidebar toolbar.
- Timeline hidden on narrow screens.
- The sidebar width remains resizable on wider screens.

## Requirement

The phone must open the UI over **HTTPS**. The trace viewer uses a service worker,
which browsers only allow on HTTPS or localhost. The Tailscale Serve URL is the
supported phone entry point:

```text
https://dmiric-desktop.tail39a444.ts.net/
```
