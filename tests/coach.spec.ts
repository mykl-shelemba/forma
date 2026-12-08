import { test, expect, type Page } from '@playwright/test';

const nav = (page: Page, name: string) => page.locator('nav').getByText(name, { exact: true }).filter({ visible: true });

async function startUpperStrength(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Змінити день' }).click();
  await page.getByLabel('Тренувальний день').selectOption('day-1');
  await page.getByRole('button', { name: 'Почати тренування' }).click();
  await expect(page.getByRole('dialog', { name: 'Як ви сьогодні?' })).toBeVisible();
}
async function skipWarmups(page: Page) {
  const label = page.locator('.set .eyebrow');
  while ((await label.innerText()).startsWith('Розминка')) await page.getByRole('button', { name: 'Пропустити підхід' }).click();
}

test('skipping the check-in keeps the programmed top set and shows a rep target', async ({ page }) => {
  await startUpperStrength(page);
  await page.getByRole('button', { name: 'Почати без опитування' }).click();
  await skipWarmups(page);
  await expect(page.locator('.prescribed strong')).toHaveText('97.5 кг × 4');
  await expect(page.locator('.prescribed')).toContainText('Діапазон 4–6');
});

test('a poor check-in lowers the load, survives a reload and is labelled', async ({ page }) => {
  await startUpperStrength(page);
  const sheet = page.getByRole('dialog');
  for (let i = 0; i < 5; i++) await sheet.getByRole('button', { name: 'Менше сну' }).click();
  await sheet.getByRole('group', { name: /Біль у м’язах/ }).getByRole('button', { name: '5', exact: true }).click();
  await sheet.getByRole('group', { name: /Енергія/ }).getByRole('button', { name: '1', exact: true }).click();
  await expect(sheet).toContainText('Готовність: низька');
  await sheet.getByRole('button', { name: 'Застосувати й почати' }).click();
  await skipWarmups(page);
  await expect(page.locator('.prescribed strong')).toContainText('92.5 кг');
  await expect(page.getByText('Легший день')).toBeVisible();
  await page.reload();
  const resume = page.getByRole('button', { name: 'Продовжити', exact: true });
  if (await resume.isVisible()) await resume.click();
  await expect(page.locator('.prescribed strong')).toContainText('92.5 кг');
});

test('a finished workout shows a personal record, and edited goals persist', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Профіль').click();
  await page.getByLabel('Талія · см').fill('87');
  await page.getByLabel('Цільова маса · кг').fill('80–82');
  await page.getByLabel('Жим · кг × повтори').fill('100 × 6');
  await page.getByLabel('Досвід · років').fill('5–8');
  await page.getByRole('button', { name: 'Зберегти зміни' }).click();
  await expect(page.getByText('Профіль збережено')).toBeVisible();
  await startUpperStrength(page);
  await page.getByRole('button', { name: 'Почати без опитування' }).click();
  await skipWarmups(page);
  await page.getByRole('spinbutton', { name: 'Фактична вага' }).fill('100');
  await page.getByLabel('Повторення').fill('5');
  await page.getByRole('button', { name: 'Завершити підхід' }).click();
  await page.getByRole('button', { name: 'Завершити', exact: true }).click();
  await page.getByRole('button', { name: 'Зберегти тренування' }).click();
  await expect(page.getByRole('heading', { name: 'Прогрес', exact: true })).toBeVisible();
  const records = page.locator('.records');
  await expect(records).toContainText('Жим штанги лежачи');
  await expect(records).toContainText('100 кг × 5');

  const goals = page.locator('.goals');
  await goals.getByRole('button', { name: 'Прийняти запропоновані' }).click();
  await goals.getByRole('button', { name: /Змінити ціль: Обхват талії/ }).click();
  await goals.getByLabel(/Ціль, см/).fill('84');
  await goals.getByRole('button', { name: 'Зберегти ціль' }).click();
  await page.reload();
  await nav(page, 'Прогрес').click();
  await expect(page.locator('.goals')).toContainText('84');
  await expect(page.locator('.goals')).toContainText('власна ціль');
});

test('profile parameters produce a recommendation for every program exercise', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Профіль').click();
  const advice = page.locator('.advice');
  await expect(advice).toContainText('Підберіть на першому підході');
  await page.getByLabel('Маса · кг', { exact: true }).fill('80');
  for (const [label, value] of [['Жим · кг × повтори', '110 × 6'], ['Тяга · кг × повтори', '140 × 4'], ['EZ-згинання · кг × повтори', '40 × 10'], ['Присідання · кг × повтори', '100 X 5']])
    await page.getByRole('textbox', { name: label, exact: true }).fill(value);
  await expect(page.getByRole('textbox', { name: 'Жим · кг × повтори', exact: true })).toHaveAccessibleDescription('≈ 1ПМ 132 кг = 110 × (1 + 6/30)');
  await expect(page.getByRole('textbox', { name: 'Присідання · кг × повтори', exact: true })).toHaveAccessibleDescription('≈ 1ПМ 116.7 кг = 100 × (1 + 5/30)');
  await page.getByRole('textbox', { name: 'EZ-згинання · кг × повтори', exact: true }).fill('40');
  await expect(page.getByRole('textbox', { name: 'EZ-згинання · кг × повтори', exact: true })).toHaveAccessibleDescription('Формат: вага × повторення, напр. 100 × 6.');
  await page.getByRole('textbox', { name: 'EZ-згинання · кг × повтори', exact: true }).fill('40*10');
  await page.getByRole('button', { name: 'Зберегти зміни' }).click();
  // Bench 110 × 6 rescales the default 97.5 kg top set; calibrate-only machines get estimates.
  await expect(advice.locator('li').filter({ hasText: 'Жим штанги лежачи · важкий' })).toContainText('107.5 кг');
  await expect(advice.locator('li').filter({ hasText: 'Тяга з опорою грудьми' })).toContainText('Оцінка з профілю');
  await expect(advice).not.toContainText('Підберіть на першому підході');
  await startUpperStrength(page);
  await page.getByRole('button', { name: 'Почати без опитування' }).click();
  await skipWarmups(page);
  await expect(page.locator('.prescribed strong')).toContainText('107.5 кг');
});

test('a hand/wrist limitation adds a check-in question and eases exercises that load the wrist', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Профіль').click();
  await page.getByRole('group', { name: 'Фізичні обмеження' }).getByRole('button', { name: 'Кисть / зап’ястя' }).click();
  await page.getByRole('button', { name: 'Зберегти зміни' }).click();
  await expect(page.getByText('Профіль збережено')).toBeVisible();
  await nav(page, 'Сьогодні').click();
  await startUpperStrength(page);
  const sheet = page.getByRole('dialog');
  await sheet.getByRole('group', { name: /Кисть \/ зап’ястя/ }).getByRole('button', { name: '4', exact: true }).click();
  await expect(sheet).toContainText('−10 % ваги та RIR 3–4');
  await sheet.getByRole('button', { name: 'Застосувати й почати' }).click();
  await skipWarmups(page);
  await expect(page.getByText('Навантажує позначені ділянки: Кисть / зап’ястя')).toBeVisible();
  await expect(page.locator('.prescribed strong')).not.toContainText('97.5 кг');
  await expect(page.locator('.prescribed strong')).toContainText('87.5 кг');
});
