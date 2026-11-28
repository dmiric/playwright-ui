// M2 evidence: an unmapped test names its spec file instead of showing a
// blank panel.
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:8102/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.ui-mode');

const test = page.getByText('an unmapped test shows the gap').first();
if (!await test.isVisible())
  await page.getByText('example.spec.ts').first().click();
await test.click();
await page.getByRole('tab', { name: 'Docs' }).click();
await page.waitForSelector('[data-testid=docs-gap]');
await page.waitForTimeout(300);

console.log('gap panel:\n' + await page.locator('[data-testid=docs-gap]').innerText());
await page.screenshot({ path: 'screenshot-docs-gap.png' });
await browser.close();
