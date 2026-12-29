import { describe, expect, it } from 'vitest';
import { mealRoute } from '@/domain/meal-route';
import { printSheet } from '@/domain/sheet';
import { parseSheet, parseTable } from '@/infrastructure/sheet-json';

const sheet = printSheet(mealRoute, 'ABCDEFGHJK', new Date(0));
const withColumn = (change: object) => ({
  ...mealRoute,
  columns: [{ ...mealRoute.columns[0], ...change }, ...mealRoute.columns.slice(1)],
});

describe('reading stored records', () => {
  it('returns exactly what was stored', () => {
    expect(parseSheet(JSON.parse(JSON.stringify(sheet)))).toEqual(sheet);
  });

  it.each([
    ['a width that is markup', withColumn({ widthMm: '1"/><script>alert(1)</script>' })],
    ['a width of zero', withColumn({ widthMm: 0 })],
    ['an unknown kind of column', withColumn({ kind: 'html' })],
    ['a cell that is an object', { ...mealRoute, rows: [{ id: 'r1', cells: { note: { a: 1 } } }] }],
    ['no rows', { ...mealRoute, rows: null }],
    ['nothing', null],
  ])('refuses %s', (_, json) => {
    expect(() => parseTable(json)).toThrow(TypeError);
  });

  it('refuses a page without a real print date', () => {
    expect(() => parseSheet({ ...sheet, printedAt: 'yesterday' })).toThrow(TypeError);
  });
});
