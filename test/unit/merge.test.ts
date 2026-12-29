import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { applyWrites } from '@/domain/cell-write';
import { cellId, type Choice, type MergePlan, type PenMark, planMerge, writesOf } from '@/domain/merge';
import { mealRoute } from '@/domain/meal-route';
import { type CellValue, printSheet, type Table } from '@/domain/sheet';

const sheet = printSheet(mealRoute, 'ABCDEFGHJK', new Date(0));
const edit = (table: Table, rowId: string, cells: Record<string, CellValue>): Table => ({
  ...table,
  rows: table.rows.map((row) => (row.id === rowId ? { ...row, cells: { ...row.cells, ...cells } } : row)),
});
const mark = (rowId: string, columnKey: string, value: CellValue): PenMark => ({ rowId, columnKey, value });
const none = new Map<string, Choice>();
const outcomes = (marks: PenMark[], now: Table) =>
  planMerge(sheet, marks, now).items.map((item) => item.outcome);

describe('planMerge', () => {
  it('lets the pen win where nothing changed since printing', () => {
    expect(outcomes([mark('r1', 'delivered', true)], mealRoute)).toEqual(['apply']);
  });

  it('reports a conflict when the office and the pen wrote different things', () => {
    const now = edit(mealRoute, 'r3', { note: 'Key is with the neighbour' });
    expect(planMerge(sheet, [mark('r3', 'note', 'Knock on the window')], now).items).toEqual([
      expect.objectContaining({
        outcome: 'conflict',
        printed: 'Key under the blue pot',
        current: 'Key is with the neighbour',
        value: 'Knock on the window',
      }),
    ]);
  });

  it('sees no conflict when both wrote the same thing, give or take a space', () => {
    const now = edit(mealRoute, 'r3', { note: 'Knock  loudly ' });
    expect(outcomes([mark('r3', 'note', 'Knock loudly')], now)).toEqual(['already']);
  });

  it('keeps ink for a person who was removed while the page was out', () => {
    const now = { ...mealRoute, rows: mealRoute.rows.filter((row) => row.id !== 'r2') };
    expect(outcomes([mark('r2', 'delivered', true)], now)).toEqual(['row-gone']);
  });

  it('points out what the volunteer read on paper that is no longer true', () => {
    const now = edit(mealRoute, 'r5', { meal: 'No nuts, no dairy' });
    expect(planMerge(sheet, [mark('r5', 'delivered', true)], now).stale).toEqual([
      { rowId: 'r5', columnKey: 'meal', printed: 'No nuts', current: 'No nuts, no dairy' },
    ]);
  });

  it('rejects ink in a cell that was never for the pen', () => {
    expect(() => planMerge(sheet, [mark('r1', 'meal', 'Halal')], mealRoute)).toThrow(RangeError);
  });
});

const applyMerge = (now: Table, plan: MergePlan, choices: ReadonlyMap<string, Choice>): Table =>
  applyWrites(now, writesOf(plan, choices)).table;

describe('merging', () => {
  it('waits until every conflict is settled', () => {
    const now = edit(mealRoute, 'r3', { note: 'Other' });
    const plan = planMerge(sheet, [mark('r3', 'note', 'Mine')], now);
    expect(() => applyMerge(now, plan, none)).toThrow('Settle every conflict');
    expect(applyMerge(now, plan, new Map([['r3/note', 'record']]))).toEqual(now);
    expect(applyMerge(now, plan, new Map([['r3/note', 'pen']])).rows[2]?.cells.note).toBe('Mine');
  });

  const note = fc.constantFrom('', 'a', 'b', 'Ring twice');
  const rowIds = mealRoute.rows.map((row) => row.id);
  const notes = fc.dictionary(fc.constantFrom(...rowIds), note);
  const settled = fc.constantFrom<Choice>('pen', 'record');

  it('never loses an office edit unless a person chose the pen, and photographing twice changes nothing', async () => {
    await fc.assert(
      fc.property(notes, notes, settled, (office, paper, choice) => {
        const now = Object.entries(office).reduce(
          (t, [id, value]) => edit(t, id, { note: value }),
          mealRoute,
        );
        const marks = Object.entries(paper).map(([id, value]) => mark(id, 'note', value));
        const plan = planMerge(sheet, marks, now);
        const choices = new Map(plan.items.map((item) => [cellId(item), choice]));
        const merged = applyMerge(now, plan, choices);
        for (const item of plan.items) {
          if (item.outcome !== 'conflict') continue;
          const kept = merged.rows.find((row) => row.id === item.rowId)?.cells.note;
          expect(kept).toBe(choice === 'pen' ? item.value : item.current);
        }
        const untouched = now.rows.filter((row) => !(row.id in paper));
        expect(merged.rows.filter((row) => !(row.id in paper))).toEqual(untouched);
        const again = planMerge(sheet, marks, merged);
        if (choice === 'pen') expect(again.items.every((item) => item.outcome === 'already')).toBe(true);
      }),
    );
  });
});
