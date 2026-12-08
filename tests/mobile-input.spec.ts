import { expect, test } from '@playwright/test';

test('touch screens support rapid taps and keep form text editable at readable size', async ({page}) => {
  await page.goto('/#exercises');
  const search = page.getByRole('textbox', { name: 'Пошук вправ' });
  await expect(page.locator('body')).toHaveCSS('touch-action', 'manipulation');
  await expect(page.locator('body')).toHaveCSS('user-select', 'none');
  await search.tap();
  await expect(search).toHaveCSS('user-select', 'text');
  expect(await search.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
  await search.fill('bench');
  await expect(search).toHaveValue('bench');
});
