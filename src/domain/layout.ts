import type { Box, Point } from './geometry';
import { type Column, isPenColumn, type Table } from './sheet';
import { CORNERS, type Corner } from './sheet-code';

/** US Letter in millimetres. Reading is scale-free, so printing it on A4 with "fit to page" also works. */
export const PAGE = { width: 215.9, height: 279.4 } as const;

const MARGIN = 12;
const MARKER = 18;
const TABLE_TOP = 44;
const HEADER_HEIGHT = 9;
const ROW_HEIGHT = 20;
const CHECK_BOX = 9;
const GAP_ABOVE_MARKERS = 5;
export const TABLE_WIDTH = PAGE.width - 2 * MARGIN;
/** Printed beside every row. The corner codes cannot see a page that bulges in the middle; these can. */
export const ROW_DOT = { radius: 1.2, fromEdge: 6.5 } as const;
/** Height kept for the printed value at the top of a text cell; the pen writes below it. */
const PRINTED_LINE = 6;

export const MAX_ROWS = Math.floor(
  (PAGE.height - MARGIN - MARKER - GAP_ABOVE_MARKERS - TABLE_TOP - HEADER_HEIGHT) / ROW_HEIGHT,
);

export interface CellBox {
  readonly rowId: string;
  readonly column: Column;
  readonly box: Box;
  /** Where ink counts as an answer. Null for context cells. */
  readonly penArea: Box | null;
}

export interface RowDots {
  readonly rowId: string;
  readonly left: Point;
  readonly right: Point;
}

export interface SheetLayout {
  readonly markers: Readonly<Record<Corner, Box>>;
  readonly headers: readonly { readonly column: Column; readonly box: Box }[];
  readonly cells: readonly CellBox[];
  readonly dots: readonly RowDots[];
}

/** One function places everything, so the printer and the reader can never disagree about where a cell is. */
export const layoutSheet = (table: Table): SheetLayout => {
  if (table.rows.length > MAX_ROWS) throw new RangeError(`A page holds ${MAX_ROWS} rows`);
  const total = table.columns.reduce((sum, column) => sum + column.widthMm, 0);
  if (total > TABLE_WIDTH + 0.01)
    throw new RangeError(`Columns are ${total} mm wide; a page fits ${TABLE_WIDTH}`);

  const right = PAGE.width - MARGIN - MARKER;
  const bottom = PAGE.height - MARGIN - MARKER;
  const origins = [
    [MARGIN, MARGIN],
    [right, MARGIN],
    [right, bottom],
    [MARGIN, bottom],
  ] as const;
  const markers = Object.fromEntries(
    CORNERS.map((corner, i) => {
      const [x, y] = origins[i] ?? origins[0];
      return [corner, { x, y, width: MARKER, height: MARKER }];
    }),
  ) as Record<Corner, Box>;

  let x = MARGIN;
  const headers = table.columns.map((column) => {
    const box = { x, y: TABLE_TOP, width: column.widthMm, height: HEADER_HEIGHT };
    x += column.widthMm;
    return { column, box };
  });

  const cells = table.rows.flatMap((row, index) =>
    headers.map(({ column, box: header }): CellBox => {
      const box = {
        x: header.x,
        y: TABLE_TOP + HEADER_HEIGHT + index * ROW_HEIGHT,
        width: header.width,
        height: ROW_HEIGHT,
      };
      return { rowId: row.id, column, box, penArea: isPenColumn(column) ? penAreaOf(column, box) : null };
    }),
  );
  const dots = table.rows.map((row, index): RowDots => {
    const y = TABLE_TOP + HEADER_HEIGHT + (index + 0.5) * ROW_HEIGHT;
    return {
      rowId: row.id,
      left: { x: ROW_DOT.fromEdge, y },
      right: { x: PAGE.width - ROW_DOT.fromEdge, y },
    };
  });
  return { markers, headers, cells, dots };
};

const penAreaOf = (column: Column, box: Box): Box =>
  column.kind === 'check'
    ? {
        x: box.x + (box.width - CHECK_BOX) / 2,
        y: box.y + (box.height - CHECK_BOX) / 2,
        width: CHECK_BOX,
        height: CHECK_BOX,
      }
    : { x: box.x, y: box.y + PRINTED_LINE, width: box.width, height: box.height - PRINTED_LINE };
