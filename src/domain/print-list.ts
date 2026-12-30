import { MAX_ROWS } from './layout';
import { pagesFor } from './own-list';
import { printSheet, type Sheet, type Table } from './sheet';

/** Prints a list on as many pages as it needs. Each page has its own code, so they can come back in any order. */
export const printList = (table: Table, newId: () => string, printedAt: Date): readonly Sheet[] => {
  const of = Math.max(1, pagesFor(table.rows.length));
  return Array.from({ length: of }, (_, i) => {
    const rows = table.rows.slice(i * MAX_ROWS, (i + 1) * MAX_ROWS);
    const sheet = printSheet({ ...table, rows }, newId(), printedAt);
    return of === 1 ? sheet : { ...sheet, part: { number: i + 1, of } };
  });
};
