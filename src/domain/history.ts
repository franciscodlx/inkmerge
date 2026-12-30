import { applyWrites, type CellWrite } from './cell-write';
import type { Table } from './sheet';

/** A change the pen made, with a small picture of the ink: the evidence behind the value. */
export interface InkWrite extends CellWrite {
  /** A PNG as a data URL. Null when it could not be drawn. */
  readonly ink: string | null;
}

export interface CellRef {
  readonly rowId: string;
  readonly columnKey: string;
}

export interface MergeEntry {
  readonly id: string;
  readonly sheetId: string;
  readonly mergedAt: string;
  /** The account's name. Null in the demo, or when the account has none. */
  readonly by: string | null;
  /** `expected` is what the record said before the merge. */
  readonly changes: readonly InkWrite[];
  readonly undone: Undone | null;
}

export interface Undone {
  readonly at: string;
  readonly by: string | null;
  /** Changed again after the merge, so undoing left them alone. */
  readonly kept: readonly CellRef[];
}

/** Older merges are dropped, and their pictures with them. */
export const MERGES_KEPT = 50;

/**
 * Undoing is a merge too: each value goes back only if it is still what the pen wrote. Whatever somebody
 * changed afterwards stays.
 */
export const undoChanges = (
  table: Table,
  changes: readonly CellWrite[],
): { readonly table: Table; readonly kept: readonly CellRef[] } => {
  const back = changes.map((change) => ({ ...change, expected: change.value, value: change.expected }));
  const { moved } = applyWrites(table, back);
  const stays = new Set(moved.map(({ rowId, columnKey }) => `${rowId}/${columnKey}`));
  const free = back.filter(({ rowId, columnKey }) => !stays.has(`${rowId}/${columnKey}`));
  return {
    table: applyWrites(table, free).table,
    kept: moved.map(({ rowId, columnKey }) => ({ rowId, columnKey })),
  };
};
