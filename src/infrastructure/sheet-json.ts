import type { CellRef, InkWrite, MergeEntry } from '@/domain/history';
import type { CellValue, Column, ColumnKind, Row, Sheet, Table } from '@/domain/sheet';

/**
 * Reads stored JSON back into the domain. Teammates can write to the shared records, and these values end
 * up in the printed page, so anything of the wrong type is refused here instead of being trusted.
 */
export const parseTable = (json: unknown): Table => {
  const { title, columns, rows } = objectOf(json);
  return { title: textOf(title), columns: parseColumns(columns), rows: listOf(rows).map(parseRow) };
};

export const parseSheet = (json: unknown): Sheet => {
  const { id, printedAt, table, part } = objectOf(json);
  const sheet = { id: textOf(id), printedAt: dateOf(printedAt), table: parseTable(table) };
  return part === undefined ? sheet : { ...sheet, part: parsePart(part) };
};

const parsePart = (json: unknown): NonNullable<Sheet['part']> => {
  const { number, of } = objectOf(json);
  return { number: countOf(number), of: countOf(of) };
};

const countOf = (json: unknown): number => {
  if (typeof json !== 'number' || !Number.isInteger(json) || json < 1)
    throw new TypeError('Expected a count');
  return json;
};

export const parseColumns = (json: unknown): readonly Column[] =>
  listOf(json).map((item) => {
    const { key, title, kind, widthMm } = objectOf(item);
    if (typeof widthMm !== 'number' || !Number.isFinite(widthMm) || widthMm <= 0) {
      throw new TypeError('A column needs a width');
    }
    return { key: textOf(key), title: textOf(title), kind: kindOf(kind), widthMm };
  });

export const parseRow = (json: unknown): Row => {
  const { id, cells } = objectOf(json);
  return {
    id: textOf(id),
    cells: Object.fromEntries(
      Object.entries(objectOf(cells)).map(([key, value]) => [key, cellValueOf(value)]),
    ),
  };
};

export const cellValueOf = (json: unknown): CellValue => (typeof json === 'boolean' ? json : textOf(json));

export const parseMerge = (json: unknown): MergeEntry => {
  const { id, sheetId, mergedAt, by, changes, undone } = objectOf(json);
  return {
    id: textOf(id),
    sheetId: textOf(sheetId),
    mergedAt: dateOf(mergedAt),
    by: nameOf(by),
    changes: listOf(changes).map(parseInkWrite),
    undone: undone === null ? null : parseUndone(undone),
  };
};

const parseUndone = (json: unknown): NonNullable<MergeEntry['undone']> => {
  const { at, by, kept } = objectOf(json);
  return { at: dateOf(at), by: nameOf(by), kept: listOf(kept).map(parseCellRef) };
};

const parseCellRef = (json: unknown): CellRef => {
  const { rowId, columnKey } = objectOf(json);
  return { rowId: textOf(rowId), columnKey: textOf(columnKey) };
};

const parseInkWrite = (json: unknown): InkWrite => {
  const { expected, value, ink } = objectOf(json);
  return {
    ...parseCellRef(json),
    expected: cellValueOf(expected),
    value: cellValueOf(value),
    ink: inkOf(ink),
  };
};

/** Only a picture held in the text itself. An address would tell its owner who looks at the history. */
const inkOf = (json: unknown): string | null =>
  typeof json === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/u.test(json) ? json : null;

const nameOf = (json: unknown): string | null => (json === null ? null : textOf(json));

const dateOf = (json: unknown): string => {
  const at = textOf(json);
  if (Number.isNaN(Date.parse(at))) throw new TypeError('Expected a date');
  return at;
};

const KINDS: readonly ColumnKind[] = ['context', 'check', 'text'];

const kindOf = (json: unknown): ColumnKind => {
  const kind = KINDS.find((candidate) => candidate === json);
  if (!kind) throw new TypeError('Unknown kind of column');
  return kind;
};

const textOf = (json: unknown): string => {
  if (typeof json !== 'string') throw new TypeError('Expected text');
  return json;
};

const listOf = (json: unknown): readonly unknown[] => {
  if (!Array.isArray(json)) throw new TypeError('Expected a list');
  return json;
};

const objectOf = (json: unknown): Readonly<Record<string, unknown>> => {
  if (typeof json !== 'object' || json === null || Array.isArray(json))
    throw new TypeError('Expected an object');
  return json as Record<string, unknown>;
};
