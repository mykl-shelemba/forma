import { test, expect } from '@playwright/test';

test('profile choices persist and the header stays visible while scrolling', async ({ page }) => {
  await page.goto('/');
  await page.locator('nav').getByText('Профіль', { exact: true }).filter({ visible: true }).click();
  await page.getByLabel('Підхід').selectOption('powerbuilding');
  await page.getByLabel('Основна мета').selectOption('strength-hypertrophy');
  await page.getByLabel('Мета щодо маси тіла').selectOption('recomposition');
  const limits = page.getByRole('group', { name: 'Фізичні обмеження' });
  await limits.getByRole('button', { name: 'Ліве коліно' }).click();
  await limits.getByRole('button', { name: 'Поперек' }).click();
  await expect(limits.getByRole('button', { name: 'Ліве коліно' })).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Зберегти зміни' }).click();
  await expect(page.getByText('Профіль збережено')).toBeVisible();
  await page.reload();
  await page.locator('nav').getByText('Профіль', { exact: true }).filter({ visible: true }).click();
  await expect(page.getByLabel('Мета щодо маси тіла')).toHaveValue('recomposition');
  await expect(page.getByRole('group', { name: 'Фізичні обмеження' }).getByRole('button', { name: 'Поперек' })).toHaveAttribute('aria-pressed', 'true');
  await page.mouse.wheel(0, 2500);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  const box = await page.locator('header.topbar').boundingBox();
  expect(box?.y).toBe(0);
  // The knee check-in question follows the selected limitation.
  await page.locator('nav').getByText('Сьогодні', { exact: true }).filter({ visible: true }).click();
  await page.getByRole('button', { name: 'Почати тренування' }).click();
  await expect(page.getByRole('dialog')).toContainText('Ліве коліно');
});
