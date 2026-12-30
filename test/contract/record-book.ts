import { expect, it } from 'vitest';
import type { Space } from '@/application/ports';
import { mealRoute } from '@/domain/meal-route';
import { printSheet } from '@/domain/sheet';
import { sheetIdFrom } from '@/domain/sheet-code';

/** What the rest of the app relies on, whether records live in a browser or in Postgres. */
export const spaceContract = (freshSpace: () => Promise<Space>): void => {
  const noteOf = async ({ records }: Space, rowId: string) =>
    (await records.load()).rows.find((row) => row.id === rowId)?.cells.note;

  it('starts with the example round, in order', async () => {
    const space = await freshSpace();
    expect(await space.records.load()).toEqual(mealRoute);
  });

  it('writes several cells at once and leaves the others alone', async () => {
    const { records } = await freshSpace();
    const moved = await records.write([
      { rowId: 'r3', columnKey: 'note', expected: 'Key under the blue pot', value: 'Knock' },
      { rowId: 'r3', columnKey: 'delivered', expected: false, value: true },
    ]);
    expect(moved).toEqual([]);
    const table = await records.load();
    expect(table.rows[2]?.cells).toEqual({ ...mealRoute.rows[2]?.cells, note: 'Knock', delivered: true });
    expect(table.rows.toSpliced(2, 1)).toEqual(mealRoute.rows.toSpliced(2, 1));
  });

  it('writes nothing when one of the cells moved, and says what it holds now', async () => {
    const space = await freshSpace();
    const moved = await space.records.write([
      { rowId: 'r1', columnKey: 'note', expected: 'Ring twice', value: 'Ring once' },
      { rowId: 'r3', columnKey: 'note', expected: 'Something older', value: 'Knock' },
      { rowId: 'gone', columnKey: 'note', expected: '', value: 'Hello' },
    ]);
    expect(moved).toHaveLength(2);
    expect(moved).toContainEqual({ rowId: 'r3', columnKey: 'note', current: 'Key under the blue pot' });
    expect(moved).toContainEqual({ rowId: 'gone', columnKey: 'note', current: null });
    expect(await noteOf(space, 'r1')).toBe('Ring twice');
  });

  it('keeps the printed copy as it was when the records change', async () => {
    const { records, sheets } = await freshSpace();
    const sheet = printSheet(
      await records.load(),
      sheetIdFrom(crypto.getRandomValues(new Uint8Array(10))),
      new Date(),
    );
    const second = {
      ...sheet,
      id: sheetIdFrom(crypto.getRandomValues(new Uint8Array(10))),
      part: { number: 2, of: 2 },
    };
    await sheets.save([sheet, second]);
    expect(await sheets.find(second.id)).toEqual(second);
    await records.write([{ rowId: 'r1', columnKey: 'note', expected: 'Ring twice', value: 'Moved away' }]);
    expect(await sheets.find(sheet.id)).toEqual(sheet);
    expect(await sheets.find('0000000000')).toBeNull();
  });

  const INK = 'data:image/png;base64,iVBORw0KGgo=';
  const printed = async ({ records, sheets }: Space) => {
    const sheet = printSheet(
      await records.load(),
      sheetIdFrom(crypto.getRandomValues(new Uint8Array(10))),
      new Date(),
    );
    await sheets.save([sheet]);
    return sheet.id;
  };
  const inked = [
    { rowId: 'r1', columnKey: 'delivered', expected: false, value: true, ink: INK },
    { rowId: 'r3', columnKey: 'note', expected: 'Key under the blue pot', value: 'Knock', ink: null },
  ];

  it('remembers a merge with its ink, and forgets one that did not happen', async () => {
    const space = await freshSpace();
    const page = await printed(space);
    const [tick, note] = inked;
    const moved = await space.history.merge(page, [tick!, { ...note!, expected: 'Something older' }]);
    expect(moved).toEqual([{ rowId: 'r3', columnKey: 'note', current: 'Key under the blue pot' }]);
    expect(await space.history.recent(10)).toEqual([]);

    expect(await space.history.merge(page, inked)).toEqual([]);
    expect(await noteOf(space, 'r3')).toBe('Knock');
    const [entry, ...others] = await space.history.recent(10);
    expect(entry).toMatchObject({ sheetId: page, changes: inked, undone: null });
    expect(others).toEqual([]);
  });

  it('undoes a merge once, and leaves alone what changed since', async () => {
    const space = await freshSpace();
    await space.history.merge(await printed(space), inked);
    await space.records.write([{ rowId: 'r3', columnKey: 'note', expected: 'Knock', value: 'Moved away' }]);
    const [entry] = await space.history.recent(1);
    const kept = [{ rowId: 'r3', columnKey: 'note' }];
    expect(await space.history.undo(entry!.id)).toEqual(kept);
    const { rows } = await space.records.load();
    expect(rows[0]?.cells.delivered).toBe(false);
    expect(rows[2]?.cells.note).toBe('Moved away');
    expect(await space.history.undo(entry!.id)).toBeNull();
    expect((await space.history.recent(1))[0]?.undone).toMatchObject({ kept });
  });
};
