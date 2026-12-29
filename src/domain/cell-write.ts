import { type CellValue, cellOf, type Column, type Row, type Table } from './sheet';

/** A change to one cell, and the value its author saw when deciding it. */
export interface CellWrite {
  readonly rowId: string;
  readonly columnKey: string;
  readonly expected: CellValue;
  readonly value: CellValue;
}

/** A cell that changed under a write. `current` is null when the whole row is gone. */
export interface MovedCell {
  readonly rowId: string;
  readonly columnKey: string;
  readonly current: CellValue | null;
}

/** Writes every cell, or none if any of them moved. Every store of records follows this rule. */
export const applyWrites = (
  table: Table,
  writes: readonly CellWrite[],
): { readonly table: Table; readonly moved: readonly MovedCell[] } => {
  const rows = new Map(table.rows.map((row) => [row.id, row]));
  const columns = new Map(table.columns.map((column) => [column.key, column]));
  const moved = writes.flatMap(({ rowId, columnKey, expected }): MovedCell[] => {
    const current = currentValue(rows.get(rowId), columns.get(columnKey));
    return current === expected ? [] : [{ rowId, columnKey, current }];
  });
  return moved.length > 0 ? { table, moved } : { table: putWrites(table, writes), moved };
};

/** Shows writes on a table without checking them. Rows nobody touched keep their identity. */
export const putWrites = (table: Table, writes: readonly CellWrite[]): Table => ({
  ...table,
  rows: table.rows.map((row) => {
    const own = writes.filter((write) => write.rowId === row.id);
    if (own.length === 0) return row;
    return {
      ...row,
      cells: { ...row.cells, ...Object.fromEntries(own.map((write) => [write.columnKey, write.value])) },
    };
  }),
});

const currentValue = (row: Row | undefined, column: Column | undefined): CellValue | null =>
  row && column ? cellOf(row, column) : null;
