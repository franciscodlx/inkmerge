import { mealRoute } from '@/domain/meal-route';
import { printSheet, type Sheet } from '@/domain/sheet';

export interface TestPage {
  readonly sheet: Sheet;
  /** What to write by hand: ✓ in a box, words on a line. The last page stays blank. */
  readonly write: Readonly<Record<string, string>>;
}

const page = (id: string, write: Readonly<Record<string, string>>): TestPage => ({
  sheet: printSheet(mealRoute, id, new Date('2027-01-05T15:00:00Z')),
  write,
});

/** Their codes never change, so a page printed today can be measured any day. */
export const testPages: readonly TestPage[] = [
  page('PAPERTEST1', {
    'r1/delivered': '✓',
    'r2/missed': '✓',
    'r3/delivered': '✓',
    'r3/note': 'Knock on the window',
    'r5/delivered': '✓',
    'r6/note': 'Back on Friday',
    'r8/delivered': '✓',
  }),
  page('PAPERTEST2', {
    'r1/missed': '✓',
    'r2/delivered': '✓',
    'r4/delivered': '✓',
    'r4/note': 'ok',
    'r6/delivered': '✓',
    'r7/missed': '✓',
    'r7/note': 'Bell is broken, call 555 0142',
    'r8/note': 'More soup',
  }),
  page('PAPERTEST3', {}),
];
