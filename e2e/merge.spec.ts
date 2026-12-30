import { expect, test } from '@playwright/test';
import { axe, fitsSmallPhone, status } from './helpers';

test('ink and office edits both survive, and the one conflict waits for a person', async ({ page }) => {
  await page.goto('/');
  await axe(page);
  await page.getByRole('button', { name: 'Make the page' }).click();
  await page.getByRole('button', { name: 'Make two office changes' }).click();
  await page.getByRole('button', { name: 'Fill in an example and read it' }).click();

  await expect(page.getByRole('heading', { name: '3. Merge the ink' })).toBeFocused();
  await expect(page.getByText('The pen left 5 marks.')).toBeVisible();
  await expect(page.getByText('It is now “No nuts, no dairy”.')).toBeVisible();

  const merge = page.getByRole('button', { name: 'Merge into the records' });
  await expect(merge).toBeDisabled();
  await page.getByLabel('Note for the next visit: what does it say?').fill('Knock on the window');
  await status(page, 'Choose a side for 1 conflict');
  await axe(page);
  await page.getByRole('radio', { name: 'Knock on the window' }).check();
  await merge.click();

  await status(page, 'Merged. 5 changes written');
  await expect(page.getByLabel('Note for the next visit, Ines Carvalho')).toHaveValue('Knock on the window');
  await expect(page.getByLabel('Meal, Joan Petrie')).toHaveValue('No nuts, no dairy');
  await expect(page.getByLabel('Delivered, Ruth Abbott')).toBeChecked();
  await expect(page.getByLabel('No answer, Samuel Ortiz')).toBeChecked();
  await expect(page.getByLabel('Delivered, Dorothy Lam')).not.toBeChecked();
});

test('drawing in a box by hand is read as a tick', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Make the page' }).click();
  await status(page, 'is ready');
  const canvas = page.getByRole('img', { name: /^Page / });
  await expect.poll(() => canvas.evaluate((node: HTMLCanvasElement) => node.width)).toBeGreaterThan(1000);
  await canvas.scrollIntoViewIfNeeded();
  // "Delivered" for the first person, as a share of the page.
  await canvas.evaluate((node) => node.scrollIntoView({ block: 'start' }));
  const box = (await canvas.boundingBox())!;
  const at = (xMm: number, yMm: number) =>
    [box.x + (xMm / 215.9) * box.width, box.y + (yMm / 279.4) * box.height] as const;
  await page.mouse.move(...at(105, 62));
  await page.mouse.down();
  await page.mouse.move(...at(107, 65), { steps: 4 });
  await page.mouse.move(...at(111, 60), { steps: 4 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Read what I wrote' }).click();
  await expect(page.getByText('The pen left 1 mark.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Ruth Abbott' })).toBeVisible();
});

test('a picture without a page explains what to do', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Make the page' }).click();
  const input = page.getByLabel('Photograph the printed page');
  await input.setInputFiles({
    name: 'cat.png',
    mimeType: 'image/png',
    buffer: await page.screenshot({ clip: { x: 0, y: 0, width: 300, height: 100 } }),
  });
  await status(page, 'No Inkmerge page in this picture');
  await input.setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') });
  await status(page, 'could not be opened as a picture');
});

test('nothing leaves the device', async ({ page }) => {
  const foreign: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('http://localhost') && !/^(data|blob):/.test(request.url()))
      foreign.push(request.url());
    if (request.method() !== 'GET') foreign.push(`${request.method()} ${request.url()}`);
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Make the page' }).click();
  await page.getByRole('button', { name: 'Fill in an example and read it' }).click();
  await expect(page.getByText('The pen left 5 marks.')).toBeVisible();
  expect(foreign).toEqual([]);
});

test('the demo survives a reload and can start over', async ({ page }) => {
  await page.goto('/');
  const note = page.getByLabel('Note for the next visit, Ruth Abbott');
  await note.fill('Ring once');
  await note.press('Tab');
  await status(page, 'Saved.');
  await page.reload();
  await expect(note).toHaveValue('Ring once');
  await page.getByRole('button', { name: 'Start the demo over' }).click();
  await expect(note).toHaveValue('Ring twice');
});

test('a choice made before the record changed again has to be made again', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Make the page' }).click();
  await page.getByRole('button', { name: 'Make two office changes' }).click();
  await page.getByRole('button', { name: 'Fill in an example and read it' }).click();
  await page.getByLabel('Note for the next visit: what does it say?').fill('Knock on the window');
  await page.getByRole('radio', { name: 'Knock on the window' }).check();
  const note = page.getByLabel('Note for the next visit, Ines Carvalho');
  await note.fill('Key is under the mat');
  await note.press('Tab');
  await status(page, 'Choose a side for 1 conflict');
  await expect(page.getByRole('radio', { name: 'Knock on the window' })).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Merge into the records' })).toBeDisabled();
});

test('fits the narrowest phone at every step', async ({ page }) => {
  await page.goto('/');
  await fitsSmallPhone(page);
  await page.getByRole('button', { name: 'Make the page' }).click();
  await status(page, 'is ready');
  await fitsSmallPhone(page);
  await page.getByRole('button', { name: 'Make two office changes' }).click();
  await page.getByRole('button', { name: 'Fill in an example and read it' }).click();
  await page.getByLabel('Note for the next visit: what does it say?').fill('Knock on the window');
  await expect(page.getByRole('radio', { name: 'Knock on the window' })).toBeVisible();
  await fitsSmallPhone(page);
});
