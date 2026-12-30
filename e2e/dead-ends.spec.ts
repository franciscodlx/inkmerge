import { expect, test } from '@playwright/test';
import { axe, fitsSmallPhone, status } from './helpers';

test('a wrong address says so and leads back', async ({ page }, testInfo) => {
  const answer = await page.goto('/nowhere');
  expect(answer?.status()).toBe(404);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('This page is not here.');
  await expect(page).toHaveTitle('This page is not here.');
  await axe(page);
  await fitsSmallPhone(page);
  await page.screenshot({ path: testInfo.outputPath('lost.png') });
  await page.getByRole('button', { name: 'Español' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Esta página no está aquí.');
  await page.getByRole('link', { name: 'Ir a Inkmerge' }).click();
  await page.getByRole('button', { name: 'Crear la hoja' }).click();
  await status(page, 'está lista');
});

test('a click made while the app is still loading is not lost', async ({ page }) => {
  // The button is on screen before the code that answers it. Hold that code back, as a slow network would.
  await page.route(/\.js(\?|$)/, async (route) => {
    await new Promise((done) => setTimeout(done, 700));
    await route.continue();
  });
  await page.goto('/', { waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Make the page' }).click();
  await status(page, 'is ready');
});

test('a crash keeps what was saved and can be tried again', async ({ page }, testInfo) => {
  await page.goto('/');
  const note = page.getByLabel('Note for the next visit, Ruth Abbott');
  await note.fill('Mine');
  await note.press('Tab');
  await page.getByRole('button', { name: 'Make the page' }).click();
  await page.evaluate(() => {
    const working = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView') ?? {};
    Element.prototype.scrollIntoView = () => {
      Object.defineProperty(Element.prototype, 'scrollIntoView', working);
      throw new Error('Broken on purpose');
    };
  });
  await page.getByRole('button', { name: 'Continue on your phone' }).click();
  await expect(page.getByRole('heading', { name: 'Something went wrong.' })).toBeFocused();
  await axe(page);
  await fitsSmallPhone(page);
  await page.screenshot({ path: testInfo.outputPath('failed.png') });
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(note).toHaveValue('Mine');
});

test('a shared link has a card, and the tab an icon', async ({ page, request }) => {
  await page.goto('/');
  const card = page.locator('meta[property="og:image"]');
  await expect(card).toHaveAttribute('content', /^https:\/\/inkmerge\.amplify\.app\/opengraph-image/);
  await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute('content', /Key under/);
  const { pathname } = new URL((await card.getAttribute('content')) ?? '');
  const icon = await page.locator('link[rel="icon"]').getAttribute('href');
  for (const path of [pathname, icon ?? '/none']) {
    expect((await request.get(path)).headers()['content-type']).toMatch(/^image\//);
  }
});
