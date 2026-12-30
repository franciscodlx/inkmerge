import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const axe = async (page: Page) => {
  // A colour that is still changing would be measured halfway.
  await page.evaluate(() => Promise.all(document.getAnimations().map((animation) => animation.finished)));
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map(({ id, nodes }) => `${id}: ${nodes[0]?.html ?? ''}`)).toEqual([]);
};

/** The narrowest screen WCAG asks for (1.4.10). Nothing may push the page wider than it. */
export const fitsSmallPhone = async (page: Page) => {
  const before = page.viewportSize();
  await page.setViewportSize({ width: 320, height: 640 });
  const tooWide = await page.evaluate(() => {
    const limit = 320;
    return document.documentElement.scrollWidth <= limit
      ? []
      : [...document.querySelectorAll('main *')]
          .filter((element) => element.getBoundingClientRect().right > limit + 1)
          .map((element) => `${element.tagName.toLowerCase()}.${element.className}`);
  });
  expect(tooWide).toEqual([]);
  if (before) await page.setViewportSize(before);
};

export const status = (page: Page, text: string | RegExp) =>
  expect(page.getByRole('status').filter({ hasText: text })).toBeVisible();
