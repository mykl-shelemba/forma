import { test, expect, type Page } from '@playwright/test';

const nav = (page: Page, name: string) => page.locator('nav').getByText(name, { exact: true }).filter({ visible: true });
// A real, large image so the high-quality path (no 1000 px downscale) is exercised.
async function image(page: Page, w = 3000, h = 4000) {
  const data = await page.evaluate(async ([w, h]) => {
    const c = new OffscreenCanvas(w, h), g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, w, h); grad.addColorStop(0, '#c33'); grad.addColorStop(1, '#33c');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.9 });
    return Array.from(new Uint8Array(await blob.arrayBuffer()));
  }, [w, h]);
  return { name: 'progress.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(data) };
}

test('progress photos can be added from Progress and after a workout, kept in high quality and deleted', async ({ page }) => {
  await page.goto('/');
  await nav(page, 'Прогрес').click();
  const gallery = page.locator('section.photos');
  await expect(gallery).toContainText('Ще немає фото');
  await gallery.locator('input[type=file]').setInputFiles(await image(page));
  await expect(gallery.locator('.grid li')).toHaveCount(1);

  // Post-workout photo is linked to the session.
  await nav(page, 'Сьогодні').click();
  await page.getByRole('button', { name: 'Почати тренування' }).click();
  await page.getByRole('button', { name: 'Почати без опитування' }).click();
  await page.getByRole('button', { name: 'Завершити', exact: true }).click();
  await page.locator('.afterphoto input[type=file]').setInputFiles(await image(page));
  await expect(page.locator('.afterphoto')).toContainText('Фото збережено');
  await page.getByRole('button', { name: 'Зберегти тренування' }).click();

  await page.reload();
  await nav(page, 'Прогрес').click();
  await expect(gallery.locator('.grid li')).toHaveCount(2);
  await expect(gallery.locator('.grid li small')).toHaveCount(1);
  await gallery.locator('.tile').first().click();
  const viewer = page.getByRole('dialog');
  const img = viewer.locator('img');
  await expect(img).toBeVisible();
  expect(await img.evaluate((el: HTMLImageElement) => Math.max(el.naturalWidth, el.naturalHeight))).toBe(4000);
  page.once('dialog', d => d.accept());
  await viewer.getByRole('button', { name: 'Видалити фото' }).click();
  await expect(gallery.locator('.grid li')).toHaveCount(1);
});
