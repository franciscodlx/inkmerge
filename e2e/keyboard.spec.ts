import { expect, type Page, test } from '@playwright/test';
import { status } from './helpers';

/** Presses Tab until the focus lands on the control. Fails if the keyboard cannot reach it. */
const tabTo = async (page: Page, name: string | RegExp) => {
  for (let i = 0; i < 90; i++) {
    await page.keyboard.press('Tab');
    const found = await page.evaluate(() => {
      const at = document.activeElement as HTMLElement | null;
      if (!at || at === document.body) return null;
      const box = at.getBoundingClientRect();
      const label = at.getAttribute('aria-label') ?? (at as HTMLInputElement).labels?.[0]?.textContent;
      return {
        name: (label ?? at.textContent).trim(),
        outline: getComputedStyle(at).outlineStyle,
        seen: box.bottom > 0 && box.top < innerHeight,
      };
    });
    if (!found) continue;
    if (typeof name === 'string' ? found.name === name : name.test(found.name)) {
      expect(found.outline).not.toBe('none');
      expect(found.seen).toBe(true);
      return;
    }
  }
  throw new Error(`The keyboard never reached ${String(name)}`);
};

test('the whole demo works without a mouse, and the focus can always be seen', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Phones have no Tab key.');
  await page.goto('/');
  await tabTo(page, 'Make the page');
  await page.keyboard.press('Enter');
  await status(page, 'is ready');
  await tabTo(page, 'Make two office changes');
  await page.keyboard.press('Enter');
  await status(page, 'Changed the note');
  await tabTo(page, 'Fill in an example and read it');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: '3. Merge the ink' })).toBeFocused();
  await tabTo(page, /what does it say\?/);
  await page.keyboard.type('Knock on the window');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Space');
  await expect(page.getByRole('radio', { name: 'Knock on the window' })).toBeChecked();
  await tabTo(page, 'Merge into the records');
  await page.keyboard.press('Enter');
  await status(page, 'Merged. 5 changes written');
  await tabTo(page, 'What was merged');
  await page.keyboard.press('Enter');
  await tabTo(page, 'Undo this merge');
  await page.keyboard.press('Enter');
  await status(page, 'Undid 5 of 5 changes.');
});
