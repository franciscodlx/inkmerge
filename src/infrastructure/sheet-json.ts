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
  const at = textOf(printedAt);
  if (Number.isNaN(Date.parse(at))) throw new TypeError('A page needs the date it was printed');
  const sheet = { id: textOf(id), printedAt: at, table: parseTable(table) };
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
