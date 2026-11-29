# Copying screenshots from a trace

Date: 29 Nov 2026. Status: **implemented in UI build 1.63.0-jh.8**.

Image attachments have a copy button in the Attachments tab. Actions that
carry an image attachment also show the copy icon in the Actions list, replacing
the paperclip for those rows. Actions with only non-image attachments keep the
paperclip. On a secure origin (`http://localhost:8101` or HTTPS) the button
writes the PNG to the clipboard. On an insecure origin, or when the browser
refuses clipboard writes, it downloads `<attachment-name>.png` instead.

The attachment response has no MIME type, so the bytes are wrapped in an
explicit `image/png` Blob before constructing the `ClipboardItem`. Without that,
Chrome rejects the write with "Failed to read or decode ClipboardItemData".

![Copy button on a full-page screenshot](../m0/screenshot-copy-screenshot.png)

![Copy icon in the Actions row](../m0/screenshot-action-copy.png)

## Full page versus step screenshots

The journey helpers attach two different images:

- `screenshot`: a viewport image, 1280×720, captured after a step with
  `page.screenshot()`.
- `full-page`: the whole page, captured with
  `page.screenshot({ fullPage: true })`.

The action-row copy button copies the first image on that action. On a step that
has only the viewport `screenshot`, it copies the partial image. The whole-page
`full-page` image is on the final **Captures the final page** step, and the
Attachments tab lists both.

To make every step copy a whole page, change `attachScreenshot` in Junior Hub's
`apps/site/tests/e2e/attachments.ts` to use `fullPage: true`:

```ts
body: await page.screenshot({ fullPage: true }),
```

## Capturing a full page

Attach the screenshot to a **test step**, not to the test:

```ts
await test.step('captures the full page', async step => {
  await step.attach('full-page', {
    body: await page.screenshot({ fullPage: true }),
    contentType: 'image/png',
  });
});
```

`step.attach` puts the image on a trace action, which is what the Attachments
tab reads. `test.info().attach` stores it on the test result and the trace viewer
does not see it.

The demo case is [m0/tests/attachment.spec.ts](../m0/tests/attachment.spec.ts).
Run it through UI mode on port 8102, open **Attachments**, and use the copy
button.

## Limits

- Clipboard image writes need a secure context. The tailnet URL
  `http://100.104.28.9:8101` downloads instead; that is a browser rule.
- Full-page screenshots can be large. One per journey keeps traces manageable.
- The image is the app at capture time, not the reconstructed snapshot at the
  selected trace step.
