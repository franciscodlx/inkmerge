/** What a cell can hold. Paper can only add: a box printed empty can be ticked, a line can be written on. */
export type CellValue = string | boolean;

export type ColumnKind = 'context' | 'check' | 'text';

export interface Column {
  readonly key: string;
  readonly title: string;
  /** `context` is printed for the reader and never read back; `check` and `text` are for the pen. */
  readonly kind: ColumnKind;
  readonly widthMm: number;
}

export interface Row {
  readonly id: string;
  readonly cells: Readonly<Record<string, CellValue>>;
}

export interface Table {
  readonly title: string;
  readonly columns: readonly Column[];
  readonly rows: readonly Row[];
}

/** The printed page: a frozen copy of the table, and the common ancestor of the later merge. */
export interface Sheet {
  readonly id: string;
  /** Which page of the printed list this is. Absent when the list fits on one. */
  readonly part?: { readonly number: number; readonly of: number };
  readonly printedAt: string;
  readonly table: Table;
}

export const isPenColumn = (column: Column): boolean => column.kind !== 'context';

export const emptyValue = (kind: ColumnKind): CellValue => (kind === 'check' ? false : '');

export const cellOf = (row: Row, column: Column): CellValue =>
  row.cells[column.key] ?? emptyValue(column.kind);

/** Text is compared the way a person would: spacing at the ends and repeated spaces do not count. */
export const sameValue = (a: CellValue, b: CellValue): boolean =>
  typeof a === 'string' && typeof b === 'string' ? tidy(a) === tidy(b) : a === b;

export const tidy = (text: string): string => text.normalize('NFC').trim().replace(/\s+/gu, ' ');

/** Freezes the table as it is now. Later edits to the records must not reach the printed copy. */
export const printSheet = (table: Table, id: string, printedAt: Date): Sheet => ({
  id,
  printedAt: printedAt.toISOString(),
  table: structuredClone(table),
});
