import { deflateRawSync } from 'node:zlib';
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { mealRoute } from '@/domain/meal-route';
import { printSheet, type Sheet } from '@/domain/sheet';
import { pageFromHash, pageLink } from '@/infrastructure/page-link';

const ORIGIN = 'https://inkmerge.amplify.app';
const sheet = printSheet(mealRoute, '0HP0V11X3J', new Date('2027-01-05T15:00:00Z'));
const linkOf = async (page: Sheet): Promise<string> => {
  const link = await pageLink(ORIGIN, page);
  if (!link) throw new Error('It does not fit');
  return link;
};
const hashOf = (content: unknown): string =>
  `#page=${deflateRawSync(typeof content === 'string' ? content : JSON.stringify(content)).toString('base64url')}`;

describe('a page in a link', () => {
  it('arrives as it left, and only after the #', async () => {
    const link = new URL(await linkOf(sheet));
    expect(link.search).toBe('');
    expect(link.pathname).toBe('/');
    expect(await pageFromHash(link.hash)).toEqual(sheet);
  });

  it('keeps its number, accents and any other text', async () => {
    await fc.assert(
      fc.property(fc.string({ unit: 'grapheme', maxLength: 40 }), async (note) => {
        const page: Sheet = {
          ...sheet,
          part: { number: 2, of: 3 },
          table: {
            ...sheet.table,
            rows: sheet.table.rows.map((row, i) => (i ? row : { ...row, cells: { ...row.cells, note } })),
          },
        };
        expect(await pageFromHash(new URL(await linkOf(page)).hash)).toEqual(page);
      }),
    );
  });

  it('is not made when it would be too dense to scan', async () => {
    const rows = sheet.table.rows.map((row) => ({
      ...row,
      cells: { ...row.cells, note: crypto.randomUUID() + crypto.randomUUID() },
    }));
    expect(await pageLink(ORIGIN, { ...sheet, table: { ...sheet.table, rows } })).toBeNull();
  });

  const [row] = sheet.table.rows;
  it.each([
    ['nothing', ''],
    ['another hash', '#return'],
    ['no code', '#page='],
    ['something that is not packed', '#page=abcd'],
    ['text that is not JSON', hashOf('hello')],
    ['another shape', hashOf({ id: sheet.id })],
    ['a made-up page code', hashOf({ ...sheet, id: '"><script>' })],
    ['no rows', hashOf({ ...sheet, table: { ...sheet.table, rows: [] } })],
    ['more rows than a page', hashOf({ ...sheet, table: { ...sheet.table, rows: Array(10).fill(row) } })],
    ['a small link that unpacks into megabytes', hashOf(' '.repeat(800_000))],
  ])('is refused when it holds %s', async (_, hash) => {
    expect(await pageFromHash(hash)).toBeNull();
  });
});
