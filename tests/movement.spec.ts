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
