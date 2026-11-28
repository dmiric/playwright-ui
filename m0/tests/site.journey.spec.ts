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

test('a first-time visitor learns what the studio does and starts a brief', async ({ page }) => {
  await test.step('opens the home page', async () => {
    await page.goto('/');
    await expect(page).toHaveTitle(/Northwind Studio/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Websites with a point of view.');
  });

  await test.step('reads the three service areas', async () => {
    await expect(page.getByRole('heading', { name: 'Three ways we help.' })).toBeVisible();
    await expect(page.locator('article.card')).toHaveCount(3);
    await expect(page.getByRole('heading', { name: 'Brand sites' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Product UI' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Content systems' })).toBeVisible();
  });

  await test.step('checks the people behind the studio', async () => {
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About us' }).click();
    await expect(page).toHaveURL(/\/about\.html$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Small on purpose.');
    await expect(page.getByRole('heading', { name: 'Ada Morrow' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Jonah Reed' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Sam Kim' })).toBeVisible();
  });

  await test.step('fills in the project brief', async () => {
    await page.getByRole('link', { name: 'Start a project' }).click();
    await expect(page).toHaveURL(/\/contact\.html$/);
    await page.getByLabel('Your name').fill('Ada Lovelace');
    await page.getByLabel('Email').fill('ada@example.com');
    await page.getByLabel('What do you need?').selectOption('product-ui');
    await page.getByLabel('The short version').fill('We need a clearer product tour for a small analytics tool.');
    await expect(page.getByRole('button', { name: 'Send project brief' })).toBeEnabled();
  });
});

test('a returning visitor uses the footer to reach the contact details', async ({ page }) => {
  await test.step('returns to the home page', async () => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  await test.step('finds the contact link in the footer', async () => {
    const footer = page.getByRole('contentinfo');
    await footer.getByRole('link', { name: 'Contact' }).click();
    await expect(page).toHaveURL(/\/contact\.html$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tell us what you are making.');
    await expect(page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Contact' })).toHaveAttribute('aria-current', 'page');
  });

  await test.step('checks the direct contact details', async () => {
    await expect(page.getByRole('link', { name: 'hello@northwind.example' })).toHaveAttribute('href', 'mailto:hello@northwind.example');
    await expect(page.getByRole('link', { name: '+1 (555) 010-2030' })).toHaveAttribute('href', 'tel:+15550102030');
    await expect(page.getByText('12 Harbor Lane, Suite 4')).toBeVisible();
    await expect(page.getByText('Monday to Thursday, 9am–4pm Pacific')).toBeVisible();
  });

  await test.step('reads what happens after sending a brief', async () => {
    await expect(page.getByRole('heading', { name: 'No funnel, just a reply.' })).toBeVisible();
    await expect(page.locator('article.card')).toHaveCount(3);
  });
});

test.describe('a mobile visitor', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('moves from the home page to the brief on a phone-sized screen', async ({ page }) => {
    await test.step('opens the site on a phone-sized screen', async () => {
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('Websites with a point of view.');
      await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    });

    await test.step('finds the about page from the header', async () => {
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'About us' }).click();
      await expect(page).toHaveURL(/\/about\.html$/);
      await expect(page.getByRole('heading', { name: 'Three rules we keep.' })).toBeVisible();
    });

    await test.step('fills the contact form', async () => {
      await page.getByRole('link', { name: 'Start a project' }).click();
      await expect(page).toHaveURL(/\/contact\.html$/);
      await page.getByLabel('Your name').fill('Sam Kim');
      await page.getByLabel('Email').fill('sam@example.com');
      await page.getByLabel('The short version').fill('A one-page site for a new ceramics studio.');
      await expect(page.getByLabel('Your name')).toHaveValue('Sam Kim');
      await expect(page.getByLabel('Email')).toHaveValue('sam@example.com');
    });
  });
});

test('a visitor cannot send an incomplete brief', async ({ page }) => {
  await test.step('opens the contact page', async () => {
    await page.goto('/contact.html');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tell us what you are making.');
  });

  await test.step('tries to send an empty form', async () => {
    await page.getByRole('button', { name: 'Send project brief' }).click();
    await expect(page.getByLabel('Your name')).toBeFocused();
    await expect.poll(() => page.locator('form').evaluate(form => form.checkValidity())).toBe(false);
  });

  await test.step('completes the required fields', async () => {
    await page.getByLabel('Your name').fill('Ada Lovelace');
    await page.getByLabel('Email').fill('ada@example.com');
    await page.getByLabel('The short version').fill('A short brief.');
    await expect.poll(() => page.locator('form').evaluate(form => form.checkValidity())).toBe(true);
  });

  await test.step('checks the form is ready to send', async () => {
    await expect(page.getByRole('button', { name: 'Send project brief' })).toBeEnabled();
    await expect(page.getByLabel('What do you need?')).toHaveValue('brand-site');
  });
});
