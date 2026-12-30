import { expect, type Page, test } from '@playwright/test';
import { axe, fitsSmallPhone, status } from './helpers';

const merge = async (page: Page) => {
  await page.getByRole('button', { name: 'Make the page' }).click();
  await page.getByRole('button', { name: 'Fill in an example and read it' }).click();
  await page.getByLabel('Note for the next visit: what does it say?').fill('Knock on the window');
  await page.getByRole('button', { name: 'Merge into the records' }).click();
  await status(page, 'Merged. 5 changes written');
};

test('a merge can be looked up with its ink, and undone without losing a later change', async ({
  page,
}, testInfo) => {
  await page.goto('/');
  await page.getByText('What was merged').click();
  await expect(page.getByText('Nothing yet.')).toBeVisible();
  await merge(page);
  await expect(page.getByText(/, by you$/)).toBeVisible();
  const ink = page.getByRole('img', { name: 'Ink for Note for the next visit, Ines Carvalho' });
  await expect(ink).toBeVisible();
  expect((await ink.getAttribute('src'))?.length).toBeLessThan(12_000);
  await axe(page);
  await fitsSmallPhone(page);
  await page.locator('.history').screenshot({ path: testInfo.outputPath('history.png') });

  const note = page.getByLabel('Note for the next visit, Ines Carvalho');
  await note.fill('Key is under the mat');
  await note.press('Tab');
  await status(page, 'Saved.');
  await page.getByRole('button', { name: 'Undo this merge' }).press('Enter');
  await status(page, 'Undid 4 of 5 changes. Changed again later, so it stays as it is: Ines Carvalho');
  await expect(page.locator('.history').getByRole('heading', { name: /^Page / })).toBeFocused();
  await expect(note).toHaveValue('Key is under the mat');
  await expect(page.getByLabel('Delivered, Ruth Abbott')).not.toBeChecked();
  await page.reload();
  await page.getByText('What was merged').click();
  await expect(page.getByText(/^Undone by you/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Undo this merge' })).toHaveCount(0);
  await axe(page);
});

test.describe('for somebody whose browser speaks Spanish', () => {
  test.use({ locale: 'es-MX' });

  test('everything is in Spanish, the paper too, and it can be changed', async ({ page }, testInfo) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Tu portapapeles es una rama.');
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page).toHaveTitle('Inkmerge: tu portapapeles es una rama');
    await page.getByRole('button', { name: 'Crear la hoja' }).click();
    await status(page, 'está lista');
    await expect(page.locator('.paper')).toContainText('Marca una casilla');
    await page.getByRole('button', { name: 'Llenar un ejemplo y leerlo' }).click();
    await page.getByLabel(/¿qué dice\?/).fill('Tocar en la ventana');
    await axe(page);
    await fitsSmallPhone(page);
    await page.getByRole('button', { name: 'Combinar con los registros' }).click();
    await status(page, 'Se escribieron 5 cambios');
    await page.getByText('Lo que se combinó').click();
    await expect(page.getByText(/, por ti$/)).toBeVisible();
    await axe(page);
    await fitsSmallPhone(page);
    await page.screenshot({ path: testInfo.outputPath('spanish.png'), fullPage: true });

    // The message on screen changes with everything else; the page already made stays as it was printed.
    await page.getByRole('button', { name: 'English' }).press('Enter');
    await status(page, 'Merged. 5 changes written');
    await expect(page.getByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.paper')).toContainText('Marca una casilla');
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Your clipboard is a branch.');
  });
});
