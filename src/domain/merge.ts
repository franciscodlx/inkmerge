import { type CellWrite } from './cell-write';
import { type CellValue, cellOf, isPenColumn, type Row, sameValue, type Sheet, type Table } from './sheet';

/** One answer the pen left on the page. Cells nobody wrote on are simply absent. */
export interface PenMark {
  readonly rowId: string;
  readonly columnKey: string;
  readonly value: CellValue;
}

interface CellMerge extends PenMark {
  readonly printed: CellValue;
}

export type MergeItem =
  /** Nobody touched the cell since it was printed: the pen wins without asking. */
  | (CellMerge & { readonly outcome: 'apply'; readonly current: CellValue })
  /** The record already says this, for example because the same page was photographed twice. */
  | (CellMerge & { readonly outcome: 'already' })
  /** The record and the pen both moved away from what was printed, in different directions. */
  | (CellMerge & { readonly outcome: 'conflict'; readonly current: CellValue })
  /** The row was removed while the page was out. */
  | (CellMerge & { readonly outcome: 'row-gone' });

/** Something the writer read on paper that is no longer true. It never blocks a merge; it explains it. */
export interface StaleContext {
  readonly rowId: string;
  readonly columnKey: string;
  readonly printed: CellValue;
  readonly current: CellValue;
}

export interface MergePlan {
  readonly items: readonly MergeItem[];
  readonly stale: readonly StaleContext[];
}

/**
 * Three-way merge with paper as one side.
 *
 * base = what was printed, theirs = what the pen wrote, ours = what the record says now.
 */
export const planMerge = (sheet: Sheet, marks: readonly PenMark[], current: Table): MergePlan => {
  const printedRows = byId(sheet.table.rows);
  const currentRows = byId(current.rows);
  const columns = new Map(sheet.table.columns.map((column) => [column.key, column]));

  const items = marks.map((mark): MergeItem => {
    const column = columns.get(mark.columnKey);
    const printedRow = printedRows.get(mark.rowId);
    if (!column || !isPenColumn(column) || !printedRow) {
      throw new RangeError(`The page has no pen cell ${mark.rowId}/${mark.columnKey}`);
    }
    const cell = { ...mark, printed: cellOf(printedRow, column) };
    const row = currentRows.get(mark.rowId);
    if (!row) return { ...cell, outcome: 'row-gone' };
    const now = cellOf(row, column);
    if (sameValue(now, mark.value)) return { ...cell, outcome: 'already' };
    if (sameValue(now, cell.printed)) return { ...cell, outcome: 'apply', current: now };
    return { ...cell, outcome: 'conflict', current: now };
  });

  const written = new Set(marks.map((mark) => mark.rowId));
  const stale = sheet.table.rows
    .filter((row) => written.has(row.id))
    .flatMap((printedRow) => {
      const row = currentRows.get(printedRow.id);
      if (!row) return [];
      return sheet.table.columns
        .filter((column) => column.kind === 'context')
        .filter((column) => !sameValue(cellOf(printedRow, column), cellOf(row, column)))
        .map((column) => ({
          rowId: row.id,
          columnKey: column.key,
          printed: cellOf(printedRow, column),
          current: cellOf(row, column),
        }));
    });
  return { items, stale };
};

export type Choice = 'pen' | 'record';

export const cellId = (cell: Pick<PenMark, 'rowId' | 'columnKey'>): string =>
  `${cell.rowId}/${cell.columnKey}`;

/** Conflicts nobody has settled yet. A merge must wait for all of them. */
export const openConflicts = (plan: MergePlan, choices: ReadonlyMap<string, Choice>): readonly MergeItem[] =>
  plan.items.filter((item) => item.outcome === 'conflict' && !choices.has(cellId(item)));

/** What the merge changes. Each write names the value it was decided against, so a later edit is never lost. */
export const writesOf = (plan: MergePlan, choices: ReadonlyMap<string, Choice>): readonly CellWrite[] => {
  if (openConflicts(plan, choices).length > 0) throw new Error('Settle every conflict before merging');
  return plan.items.flatMap((item) => {
    const penWins =
      item.outcome === 'apply' || (item.outcome === 'conflict' && choices.get(cellId(item)) === 'pen');
    return penWins
      ? [{ rowId: item.rowId, columnKey: item.columnKey, expected: item.current, value: item.value }]
      : [];
  });
};

const byId = (rows: readonly Row[]): ReadonlyMap<string, Row> => new Map(rows.map((row) => [row.id, row]));
