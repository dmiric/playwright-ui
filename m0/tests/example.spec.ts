/**
 * Copyright (c) Junior Hub contributors.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { test, expect } from '@playwright/test';

test('stock runner loads the forked UI', async ({ page }) => {
  await page.setContent('<h1>M0</h1><p>served by stock @playwright/test</p>');
  await test.step('reads the heading', async () => {
    await expect(page.getByRole('heading')).toHaveText('M0');
  });
});

test('an unmapped test shows the gap', async ({ page }) => {
  await page.setContent('<h1>No docs yet</h1>');
});
