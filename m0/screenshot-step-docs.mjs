// M2 evidence: run the scratch test, select its step, and capture the
// step-level documentation instead of the test-level section.
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:8102/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.ui-mode');

const test = page.getByText('stock runner loads the forked UI').first();
if (!await test.isVisible())
  await page.getByText('example.spec.ts').first().click();
await test.click();

await page.getByTitle(/^Run all/).click();
const step = page.locator('.action-list-container').getByText('reads the heading').first();
await step.waitFor({ timeout: 60000 });
await page.waitForTimeout(1000);
await step.click();
await page.waitForTimeout(500);

await page.getByRole('tab', { name: 'Docs' }).click();
await page.waitForSelector('[data-testid=docs-panel]');
await page.waitForTimeout(500);

console.log('docs panel:\n' + await page.locator('[data-testid=docs-panel]').innerText());
await page.screenshot({ path: 'screenshot-step-docs.png' });
await browser.close();
