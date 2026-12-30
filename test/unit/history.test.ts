import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyWrites, type CellWrite } from '@/domain/cell-write';
import { undoChanges } from '@/domain/history';
import { mealRoute } from '@/domain/meal-route';
import { parseMerge } from '@/infrastructure/sheet-json';

const writeTo = (rowId: string, expected: string, value: string): CellWrite => ({
  rowId,
  columnKey: 'note',
  expected,
  value,
});
const noteOf = (table: typeof mealRoute, id: string) => table.rows.find((row) => row.id === id)?.cells.note;

describe('undoing a merge', () => {
  it('gives back the table from before when nobody touched it since', async () => {
    const rows = fc.uniqueArray(fc.constantFrom(...mealRoute.rows.map(({ id }) => id)), { minLength: 1 });
    await fc.assert(
      fc.property(rows, fc.string(), (ids, value) => {
        const changes = ids.map((id) => writeTo(id, String(noteOf(mealRoute, id)), value));
        const { table } = applyWrites(mealRoute, changes);
        expect(undoChanges(table, changes)).toEqual({ table: mealRoute, kept: [] });
      }),
    );
  });

  it('keeps what somebody wrote after the merge, and says which', () => {
    const changes = [writeTo('r1', 'Ring twice', 'Ring once'), writeTo('r2', '', 'Gate is open')];
    const merged = applyWrites(mealRoute, changes).table;
    const later = applyWrites(merged, [writeTo('r1', 'Ring once', 'Do not ring')]).table;
    const { table, kept } = undoChanges(later, changes);
    expect(kept).toEqual([{ rowId: 'r1', columnKey: 'note' }]);
    expect(noteOf(table, 'r1')).toBe('Do not ring');
    expect(noteOf(table, 'r2')).toBe('');
  });
});

describe('history that a teammate could have tampered with', () => {
  const entry = (ink: unknown) => ({
    id: 'a',
    sheetId: 'b',
    mergedAt: '2026-12-29T18:00:00Z',
    by: null,
    changes: [{ rowId: 'r1', columnKey: 'note', expected: '', value: 'x', ink }],
    undone: null,
  });

  it.each([
    'https://example.com/spy.png',
    'data:image/svg+xml;base64,PHN2Zz4=',
    'data:image/png;base64,AAAA" onerror="x',
    42,
  ])('drops a picture that is not one: %s', (ink) => {
    expect(parseMerge(entry(ink)).changes[0]?.ink).toBeNull();
  });

  it('refuses a date that is not a date', () => {
    expect(() => parseMerge({ ...entry(null), mergedAt: 'soon' })).toThrow(TypeError);
  });
});
