// M3 evidence: open a journey trace in UI mode, toggle full screen, confirm
// that only the actions list and preview remain, then restore every pane.
// Start the UI server on 8102 before running this.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:8102/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.ui-mode');

const title = 'a first-time visitor learns what the studio does and starts a brief';
const test = page.getByText(title).first();
if (!await test.isVisible())
  await page.getByText('site.journey.spec.ts').first().click();
await test.click();
await page.getByTitle(/^Run all/).click();
await page.locator('.action-list-container').getByText('opens the home page').first().waitFor({ timeout: 60000 });
await page.waitForTimeout(1000);

const toggle = page.getByTestId('fullscreen-toggle');
const uiSidebar = page.locator('.ui-mode > .split-view > .split-view-sidebar');
const actions = page.locator('.action-list-container').getByText('opens the home page');
assert.equal(await toggle.getAttribute('title'), 'Full screen');
assert.equal(await uiSidebar.isVisible(), true);
assert.equal(await page.locator('.timeline-view-container').count(), 1);
assert.equal(await actions.count(), 1);

await toggle.click();
await page.waitForTimeout(500);
assert.equal(await toggle.locator('span').getAttribute('class'), 'codicon codicon-screen-normal');
assert.equal(await toggle.getAttribute('title'), 'Exit full screen');
assert.equal(await uiSidebar.isVisible(), false);
assert.equal(await page.locator('.workbench > .split-view > .split-view-sidebar').count(), 0);
assert.equal(await page.locator('.timeline-view-container').count(), 0);
assert.equal(await actions.count(), 1);
assert.equal(await page.locator('.snapshot-tab').isVisible(), true);

// The frame should fill the wrapper in full screen, with no letterboxing.
const wrapperBox = await page.locator('.snapshot-wrapper').boundingBox();
const frameBox = await page.locator('.snapshot-container').boundingBox();
assert.ok(wrapperBox && frameBox, 'preview boxes missing');
assert.ok(Math.abs(wrapperBox.height - frameBox.height) <= 2, 'preview does not fill the wrapper height');
assert.ok(Math.abs(wrapperBox.width - frameBox.width) <= 2, 'preview does not fill the wrapper width');
await page.screenshot({ path: 'screenshot-fullscreen.png' });

await toggle.click();
await page.waitForTimeout(1000);
assert.equal(await uiSidebar.isVisible(), true);
assert.equal(await page.locator('.workbench > .split-view > .split-view-sidebar').count(), 1);
assert.equal(await page.locator('.timeline-view-container').count(), 1);
assert.equal(await actions.count(), 1);
assert.equal(await page.locator('.snapshot-tab').isVisible(), true);
await page.screenshot({ path: 'screenshot-fullscreen-restored.png' });

console.log('fullscreen check: sidebars, timeline and properties hide; actions and preview stay; selection survives restore');
await browser.close();
