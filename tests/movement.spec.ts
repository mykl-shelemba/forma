import { expect, test } from '@playwright/test';

test('bench press uses a compact library preview and a two-position technique diagram', async ({page}, testInfo) => {
  await page.setViewportSize({width:360,height:800});
  await page.goto('/#exercises');
  await page.getByRole('textbox',{name:'Пошук вправ'}).fill('barbell bench press');
  const card = page.locator('.exercise-card').first();
  await expect(card).toBeVisible();
  await expect(card.locator('svg text')).toHaveCount(0);
  await card.click();
  const diagram = page.getByRole('dialog').locator('.movement');
  await expect(diagram.locator('text')).toHaveText(['Початок','Завершення']);
  await diagram.screenshot({path:testInfo.outputPath('bench-press.png')});
});

test('find a new exercise in English and add it to a workout day in Ukrainian', async ({page}) => {
  await page.goto('/#exercises');
  await page.getByRole('textbox',{name:'Пошук вправ'}).fill('Dumbbell Romanian deadlift');
  const name = 'Румунська тяга з гантелями';
  const card = page.getByRole('button',{name:new RegExp(name)});
  await card.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('.movement text')).toHaveText(['Початок','Завершення']);
  await dialog.getByRole('button',{name:'Закрити'}).click();
  await page.locator('nav').getByText('Програма',{exact:true}).filter({visible:true}).click();
  await page.getByRole('button',{name:'Додати вправу',exact:true}).click();
  await dialog.getByRole('combobox',{name:'Вправа',exact:true}).selectOption('db-rdl');
  await dialog.getByRole('button',{name:'Зберегти',exact:true}).click();
  await page.reload();
  await expect(page.locator('.plan-list')).toContainText(name);
});
