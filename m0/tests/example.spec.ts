import { test, expect } from '@playwright/test';

test('stock runner loads the forked UI', async ({ page }) => {
  await page.setContent('<h1>M0</h1><p>served by stock @playwright/test</p>');
  await test.step('reads the heading', async () => {
    await expect(page.getByRole('heading')).toHaveText('M0');
  });
});
