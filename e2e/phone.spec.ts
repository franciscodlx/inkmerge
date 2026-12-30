import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { devices, expect, type Locator, type Page, test } from '@playwright/test';
import { prepareZXingModule, readBarcodes } from 'zxing-wasm/reader';
import { axe, fitsSmallPhone, status } from './helpers';

/** Reads the code from the pixels on the screen, as a phone would. */
const scan = async (code: Locator): Promise<string> => {
  const wasm = await readFile(createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm'));
  prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(wasm).buffer } });
  const [found] = await readBarcodes(new Blob([new Uint8Array(await code.screenshot())]), {
    formats: ['QRCode'],
  });
  if (!found) throw new Error('No code can be read on the screen');
  return found.text;
};

const showCode = async (page: Page): Promise<string> => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Make the page' }).click();
  await page.getByRole('button', { name: 'Continue on your phone' }).press('Enter');
  return scan(page.getByRole('img', { name: /^Code that opens page/ }));
};

test('a page made on the computer is read and merged on the phone', async ({ page, browser }, testInfo) => {
  const link = await showCode(page);
  await axe(page);
  await fitsSmallPhone(page);
  await page.locator('.phone').screenshot({ path: testInfo.outputPath('panel.png') });

  const context = await browser.newContext({ ...devices['Pixel 7'] });
  const phone = await context.newPage();
  const asked: string[] = [];
  phone.on('request', (request) => asked.push(request.url() + (request.postData() ?? '')));
  await phone.goto(link);
  await status(phone, /^Page \w{10} is ready on this device/);
  await expect(phone.locator('#return')).toBeFocused();
  expect(new URL(phone.url()).hash).toBe('');
  await axe(phone);
  await phone.screenshot({ path: testInfo.outputPath('phone.png') });
  await phone.getByRole('button', { name: 'Fill in an example and read it' }).click();
  await phone.getByLabel('Note for the next visit: what does it say?').fill('Knock on the window');
  await phone.getByRole('button', { name: 'Merge into the records' }).click();
  await status(phone, 'Merged. 5 changes written');
  // The page travels inside the code: no server was told what it says.
  const packed = new URL(link).hash.slice('#page='.length);
  expect(asked.filter((sent) => sent.includes(packed) || sent.includes('Carvalho'))).toEqual([]);
  await context.close();
});

test('a link never replaces a list without a yes', async ({ page }) => {
  const link = await showCode(page);
  const note = page.getByLabel('Note for the next visit, Ruth Abbott');
  await note.fill('Mine');
  await note.press('Tab');
  await status(page, 'Saved.');

  // Pasted over the open app: only the part after the # changes.
  await page.goto(link);
  await expect(page.getByText(/This link brings a printed page of “Tuesday lunch round/)).toBeVisible();
  await axe(page);
  await page.getByRole('button', { name: 'Not now' }).click();
  await expect(note).toHaveValue('Mine');

  await page.goto(link);
  await page.getByRole('button', { name: 'Open the page' }).click();
  await expect(note).toHaveValue('Ring twice');

  await page.goto('/#page=broken');
  const alert = page.getByRole('alert').filter({ hasText: 'This link does not hold a page' });
  await expect(alert).toBeVisible();
  await expect(note).toHaveValue('Ring twice');
  await page.goto(link);
  await page.getByRole('button', { name: 'Open the page' }).click();
  await expect(alert).toHaveCount(0);
});
