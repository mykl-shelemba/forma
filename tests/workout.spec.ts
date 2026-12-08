import { test, expect, type Page } from '@playwright/test';

function nav(page: Page, name: string) {
  return page.locator('nav').getByText(name, { exact: true }).filter({ visible: true });
}

test('create an exercise from a movement template, view its anatomy, and find it after reload', async ({
  page,
}) => {
  await page.goto('/');
  await nav(page, 'Вправи').click();
  await page.getByRole('button', { name: 'Створити вправу' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Назва українською').fill('Жим вузьким хватом');
  await dialog.getByLabel('Назва англійською').fill('Close-grip press');
  await dialog.getByRole('button', { name: 'Зберегти' }).click();
  await expect(dialog.getByRole('heading', { name: 'Жим вузьким хватом' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Карта м’язів' }).click();
  await expect(dialog.locator('svg').first()).toBeVisible();
  await dialog.getByRole('button', { name: 'Закрити' }).click();
  await page.reload();
  await nav(page, 'Вправи').click();
  await page.getByRole('textbox', { name: 'Пошук вправ' }).fill('Close-grip press');
  await expect(page.getByRole('button', { name: /Жим вузьким хватом/ })).toHaveCount(1);
});

test('edit and duplicate a workout day and persist independent prescriptions', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Програма').click();
  await page.getByRole('button', { name: 'Дублювати день' }).click();
  await page.getByRole('button', { name: 'Редагувати день' }).click();
  await page.getByRole('dialog').getByLabel('Назва', { exact: true }).fill('Тестовий день');
  await page.getByRole('dialog').getByRole('button', { name: 'Зберегти' }).click();
  await page
    .getByRole('button', { name: /^Налаштувати / })
    .first()
    .click();
  await page.getByRole('dialog').getByLabel('Вага, кг').fill('75');
  await page.getByRole('dialog').getByRole('button', { name: 'Зберегти' }).click();
  await expect(page.locator('.plan-list li').first()).toContainText('75 кг');
  await page.reload();
  await nav(page, 'Програма').click();
  await expect(page.locator('.plan-list li').first()).toContainText('97.5 кг');
  await page.getByRole('button', { name: /Тестовий день/ }).click();
  await expect(page.locator('.plan-list li').first()).toContainText('75 кг');
});

test('log a set offline, recover the rest timer after a reload and save the workout', async ({
  page,
  context,
}) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Почати тренування' })).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller)
      await new Promise<void>((resolve) =>
        navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }),
      );
  });
  await context.setOffline(true);
  await page.getByRole('button', { name: 'Почати тренування' }).click();
  await page.getByRole('button', { name: 'Почати без опитування' }).click();
  await page.getByRole('button', { name: 'Порядок', exact: true }).click();
  const order = page.locator('.orderrow');
  const first = (await order.first().locator('span').innerText()).replace(/^1\. /, '');
  await order.first().getByRole('button', { name: 'Вниз' }).click();
  await expect(order.nth(1)).toContainText(first);
  await order.nth(1).getByRole('button', { name: 'Вгору' }).click();
  await page.getByRole('button', { name: 'До вправи' }).click();
  await page.getByRole('spinbutton', { name: 'Фактична вага' }).fill('20');
  await page.getByRole('button', { name: '+1 повт.', exact: true }).click();
  await page.getByRole('button', { name: 'Завершити підхід' }).click();
  const rest = page.getByRole('article', { name: 'Таймер відпочинку' });
  await expect(rest).toBeVisible();
  await rest.getByRole('button', { name: 'Пауза / запуск таймера' }).click();
  const remaining = await rest.locator('.ring').innerText();
  await page.reload();
  const resume = page.getByRole('button', { name: 'Продовжити', exact: true });
  if (await resume.isVisible()) await resume.click();
  await expect(rest).toBeVisible();
  await expect(rest.locator('.ring')).toHaveText(remaining);
  await rest.getByRole('button', { name: 'Пропустити', exact: true }).click();
  await page.getByRole('button', { name: 'Змінити', exact: true }).first().click();
  await page.locator('.editset input[name=reps]').fill('8');
  await page.locator('.editset').getByRole('button', { name: 'Зберегти' }).click();
  await expect(page.locator('tbody')).toContainText('20 × 8');
  await page.getByText('Заміна вправи', { exact: true }).click();
  await page.getByLabel('Альтернатива').selectOption('bridge');
  await page.getByRole('button', { name: 'Замінити', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Сідничний міст на підлозі' })).toBeVisible();
  await page.getByRole('button', { name: 'Завершити підхід' }).click();
  await page.getByRole('button', { name: 'Завершити', exact: true }).click();
  await page.getByRole('button', { name: 'Зберегти тренування' }).click();
  await expect(page.getByRole('heading', { name: 'Прогрес', exact: true })).toBeVisible();
  await page.locator('.history li button').first().click();
  await expect(page.getByRole('dialog')).toContainText('Сідничний міст на підлозі');
  await page.getByRole('dialog').getByRole('button', { name: 'Закрити' }).click();
  await nav(page, 'Сьогодні').click();
  await expect(page.getByRole('button', { name: 'Почати тренування' })).toBeVisible();
});

test('primary screens fit a 360px mobile viewport', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/');
  for (const name of ['Сьогодні', 'Програма', 'Вправи', 'Прогрес', 'Профіль']) {
    await nav(page, name).click();
    await expect(page.getByRole('heading', { name, exact: true }).first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  }
});

test('back-off and next-set recommendations adapt to actual performance', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Змінити день' }).click();
  await page.getByLabel('Тренувальний день').selectOption('day-1');
  await page.getByRole('button', { name: 'Почати тренування' }).click();
  await page.getByRole('button', { name: 'Почати без опитування' }).click();
  const label = page.locator('.set .eyebrow');
  while ((await label.innerText()).startsWith('Розминка')) await page.getByRole('button', { name: 'Пропустити підхід' }).click();
  const prescribed = page.locator('.prescribed strong');
  // Top set: 100 kg × 5 at the target RIR. Back-off defaults to an 8% reduction, rounded to 2.5 kg.
  await page.getByRole('spinbutton', { name: 'Фактична вага' }).fill('100');
  await page.getByLabel('Повторення').fill('5');
  await page.getByLabel('RIR', { exact: true }).fill('2');
  await page.getByRole('button', { name: 'Завершити підхід' }).click();
  await expect(page.getByRole('article', { name: 'Таймер відпочинку' })).toBeVisible();
  await expect(prescribed).toContainText('92.5 кг');
  // Back-off reached failure (RIR 0 vs target 2): the next set drops one increment.
  await page.getByLabel('Повторення').fill('5');
  await page.getByLabel('RIR', { exact: true }).fill('0');
  await page.getByRole('button', { name: 'Завершити підхід' }).click();
  await expect(prescribed).toContainText('90 кг');
  await expect(page.locator('.reason')).toContainText('Зменште навантаження');
  await page.reload();
  const resume = page.getByRole('button', { name: 'Продовжити', exact: true });
  if (await resume.isVisible()) await resume.click();
  await expect(prescribed).toContainText('90 кг');
});
