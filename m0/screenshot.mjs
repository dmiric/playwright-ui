// M0 evidence: open the stock test server's root, follow the redirect to
// /trace/uiMode.html?ws=..., and capture the UI that is loaded from the fork build.
import { chromium } from 'playwright';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://127.0.0.1:8102/', { waitUntil: 'domcontentloaded' });
await page.waitForSelector('.ui-mode', { timeout: 15000 });
await page.waitForTimeout(1500);
console.log('title:', await page.title());
console.log('url:', page.url());
console.log('script:', await page.evaluate(() => document.querySelector('script[type=module]')?.getAttribute('src')));
await page.screenshot({ path: 'screenshot-stock-ui.png' });
await browser.close();
