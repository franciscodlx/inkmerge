import { expect, type Page, test } from '@playwright/test';
import { axe, fitsSmallPhone, status } from './helpers';

const tools = [
  'Tool,Shelf,Returned,Condition,Inventory code',
  ...Array.from({ length: 14 }, (_, i) => `Drill ${i + 1},B${i + 1},no,,INV-000${i}`),
].join('\n');

const choose = async (page: Page, name: string, content: string | Buffer) => {
  const panel = page.getByText('Use your own list');
  if (!(await page.getByLabel(/Choose a CSV file/).isVisible())) await panel.click();
  await page
    .getByLabel(/Choose a CSV file/)
    .setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from(content) });
};

/** Photographs of the printed pages, last page first, each with a tick for its first row. */
const photos = (page: Page) =>
  page.evaluate(async () => {
    const shots: string[] = [];
    for (const svg of [...document.querySelectorAll('.paper svg')].reverse()) {
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [1295, 1676];
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0, 1295, 1676);
      // The tick box is the only square frame drawn in the text colour.
      const box = svg.querySelector('rect[width="9"][height="9"]')!;
      const [x, y] = [Number(box.getAttribute('x')) * 6, Number(box.getAttribute('y')) * 6];
      context.strokeStyle = '#1f3fa8';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 12, y + 30);
      context.lineTo(x + 24, y + 42);
      context.lineTo(x + 46, y + 10);
      context.stroke();
      shots.push(canvas.toDataURL('image/png').split(',')[1]!);
    }
    return shots;
  });

test('somebody’s own list goes out on two pages and comes back in any order', async ({ page }, testInfo) => {
  await page.goto('/');
  await choose(page, 'Tool loans.csv', tools);
  await expect(page.getByLabel('Name of the list')).toHaveValue('Tool loans');
  await status(page, '14 rows, 2 pages.');
  await expect(page.getByRole('group', { name: 'Returned' }).getByLabel('Tick box')).toBeChecked();
  await expect(page.getByRole('group', { name: 'Shelf' }).getByLabel('Tick box')).toHaveCount(0);
  await page.getByRole('group', { name: 'Inventory code' }).getByLabel('Leave out').check();
  await axe(page);
  await fitsSmallPhone(page);
  await page.locator('.own-list').screenshot({ path: testInfo.outputPath('own-list.png') });
  await page.getByRole('button', { name: 'Use this list' }).click();

  await status(page, 'Tool loans is ready.');
  await expect(page.getByRole('heading', { name: '1. Print the records' })).toBeFocused();
  await expect(page.getByRole('columnheader', { name: 'Inventory code' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Make 2 pages' }).click();
  await status(page, '2 pages are ready.');
  // Exactly two sheets of paper, with no blank one in between.
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1');
  expect(pdf.match(/\/Type\s*\/Page\b/gu)).toHaveLength(2);
  await expect(page.getByRole('button', { name: 'Fill in an example' })).toHaveCount(0);
  await page.getByLabel('Page to write on').selectOption('Page 2 of 2');
  await axe(page);
  await fitsSmallPhone(page);

  const buffers = (await photos(page)).map((data) => Buffer.from(data, 'base64'));
  await page
    .getByLabel('Photograph the printed page')
    .setInputFiles([
      ...buffers.map((buffer, i) => ({ name: `photo-${i}.png`, mimeType: 'image/png', buffer })),
      { name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('hello') },
    ]);
  await status(page, 'Read 2 pages. 1 of 3 pictures could not be used.');
  const merge = page.getByRole('button', { name: 'Merge into the records' });
  await expect(page.getByText('Page 1 of 2, and 1 more to check after this one.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Drill 1', exact: true })).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath('own-review.png'), fullPage: true });
  await merge.click();
  await status(page, '1 more to check.');
  await expect(page.getByRole('heading', { name: 'Drill 10', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: '3. Merge the ink' })).toBeFocused();
  await merge.click();
  for (const name of ['Drill 1', 'Drill 10']) {
    await expect(page.getByLabel(`Returned, ${name}`, { exact: true })).toBeChecked();
  }
  await expect(page.getByLabel('Returned, Drill 2', { exact: true })).not.toBeChecked();

  // What came back can leave again, and it survives a reload.
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download as CSV' }).click();
  expect((await download).suggestedFilename()).toBe('Tool-loans.csv');
  await page.reload();
  await expect(page.getByLabel('Returned, Drill 10', { exact: true })).toBeChecked();
  await page.getByRole('button', { name: 'Start the demo over' }).click();
  await expect(page.getByLabel('Meal, Joan Petrie')).toHaveValue('No nuts');
});

test('a file that cannot be used says what to do', async ({ page }) => {
  await page.goto('/');
  await choose(page, 'book.xlsx', Buffer.from([80, 75, 3, 4, 0, 0]));
  await expect(page.getByText('That is not a CSV file.')).toBeVisible();
  await choose(page, 'empty.csv', 'Name,Note');
  await expect(page.getByText('needs a first line with the column names')).toBeVisible();
  // Saved by an older Excel, in the Windows alphabet.
  await choose(page, 'lista.csv', Buffer.from('Nombre;Zona\nBegoña;Norte', 'latin1'));
  await expect(page.getByText('For example: Begoña')).toBeVisible();
  await status(page, 'Choose at least one tick box or written note');
  const use = page.getByRole('button', { name: 'Use this list' });
  await expect(use).toHaveAttribute('aria-disabled', 'true');
  await use.press('Enter');
  await expect(use).toBeVisible();
});
