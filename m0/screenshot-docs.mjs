// M2 evidence: select the scratch test, open the Docs tab, and capture the
// mapped section plus the document's status line.
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:8102/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.ui-mode');

// The tree shows the spec file and, under it, the test.
const test = page.getByText('stock runner loads the forked UI').first();
if (!await test.isVisible())
  await page.getByText('example.spec.ts').first().click();
await test.click();

const docsTab = page.getByRole('tab', { name: 'Docs' });
await docsTab.click();
await page.waitForSelector('[data-testid=docs-panel]');
await page.waitForTimeout(500);

console.log('title:', await page.title());
console.log('docs panel:\n' + await page.locator('[data-testid=docs-panel]').innerText());
await page.screenshot({ path: 'screenshot-docs-tab.png' });
await browser.close();
