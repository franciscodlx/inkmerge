import { MAX_ROWS, TABLE_WIDTH } from './layout';
import { cellOf, type CellValue, type ColumnKind, type Table, tidy } from './sheet';

export const MAX_RECORDS = 100;
export const MAX_TITLE = 50;
const MAX_CELL = 500;
const MAX_ROW = 1500;

export type ColumnUse = ColumnKind | 'left-out';

export interface ColumnDraft {
  readonly title: string;
  readonly use: ColumnUse;
  /** A tick box can only hold yes or no. */
  readonly canTick: boolean;
  /** The first value found, so that a person recognises the column. */
  readonly sample: string;
}

/** Somebody's file, before they say what each column is for. The first column names each row. */
export interface ListDraft {
  readonly columns: readonly ColumnDraft[];
  readonly rows: readonly (readonly string[])[];
}

export type FileProblem =
  | { readonly problem: 'no-rows' }
  | { readonly problem: 'too-many-rows'; readonly rows: number }
  | { readonly problem: 'long-row'; readonly row: number };

export type ListProblem = 'too-wide' | 'nothing-to-write';

const YES = /^(?:yes|y|true|1|x|✓|✔|done|s[ií])$/iu;
const NO = /^(?:no|n|false|0|-)?$/iu;

/** What to call what the file left without a name. */
export interface Unnamed {
  readonly row: (number: number) => string;
  readonly column: (number: number) => string;
}

const UNNAMED: Unnamed = { row: (number) => `Row ${number}`, column: (number) => `Column ${number}` };

export const draftList = (
  cells: readonly (readonly string[])[],
  unnamed: Unnamed = UNNAMED,
): ListDraft | FileProblem => {
  const [header, ...body] = cells;
  if (!header || body.length === 0) return { problem: 'no-rows' };
  if (body.length > MAX_RECORDS) return { problem: 'too-many-rows', rows: body.length };
  const long = body.findIndex(
    (row) => row.some((cell) => cell.length > MAX_CELL) || row.join('').length > MAX_ROW,
  );
  if (long >= 0) return { problem: 'long-row', row: long + 1 };

  const width = Math.max(header.length, ...body.map((row) => row.length));
  const rows = body.map((row, at) =>
    Array.from({ length: width }, (_, i) => {
      const value = row[i] ?? '';
      if (i === 0) return value || unnamed.row(at + 1);
      return value.replace(/\s*\n\s*/gu, ', ');
    }),
  );
  const columns = Array.from({ length: width }, (_, i): ColumnDraft => {
    const values = rows.map((row) => row[i] ?? '');
    const canTick = i > 0 && values.every((value) => YES.test(value) || NO.test(value));
    const sample = values.find(Boolean) ?? '';
    return {
      title: tidy(header[i] ?? '').slice(0, 60) || unnamed.column(i + 1),
      canTick,
      sample: sample.split('\n')[0] ?? '',
      use: i === 0 || !canTick ? 'context' : sample ? 'check' : 'text',
    };
  });
  return { columns, rows };
};

/** Turns the draft into records, or says why no page could hold them. */
export const buildList = (title: string, { columns, rows }: ListDraft): Table | ListProblem => {
  const kept = columns.flatMap(({ title: name, use }, at) =>
    use === 'left-out' ? [] : [{ key: `c${at + 1}`, title: name, kind: use, at }],
  );
  if (!kept.some(({ kind }) => kind !== 'context')) return 'nothing-to-write';
  const widths = fitColumns(
    kept.map(({ kind, at }) => ({ kind, longest: longestLine(rows.map((row) => row[at] ?? '')) })),
  );
  if (!widths) return 'too-wide';
  return {
    title: tidy(title).slice(0, MAX_TITLE) || 'My list',
    columns: kept.map(({ key, title: name, kind }, i) => ({
      key,
      title: name,
      kind,
      widthMm: widths[i] ?? 0,
    })),
    rows: rows.map((row, index) => ({
      id: `r${index + 1}`,
      cells: Object.fromEntries(
        kept.map(({ key, kind, at }): [string, CellValue] => {
          const value = row[at] ?? '';
          return [key, kind === 'check' ? YES.test(value) : value];
        }),
      ),
    })),
  };
};

export const pagesFor = (rows: number): number => Math.ceil(rows / MAX_ROWS);

/** The records as rows of text, header first: what a person takes back to their own spreadsheet. */
export const listAsText = (
  table: Table,
  { yes, no }: { readonly yes: string; readonly no: string } = { yes: 'yes', no: 'no' },
): readonly (readonly string[])[] => [
  table.columns.map((column) => column.title),
  ...table.rows.map((row) =>
    table.columns.map((column) => {
      const value = cellOf(row, column);
      return typeof value === 'boolean' ? (value ? yes : no) : value;
    }),
  ),
];

/** The least a column can be and still be read, or written in by hand. */
const LEAST_MM: Readonly<Record<ColumnKind, number>> = { check: 21.5, context: 24, text: 48 };
const MM_PER_LETTER = 1.65;
const WIDEST_CONTEXT_MM = 60;

/** Printed columns grow to fit what they say; the pen gets whatever is left. Null when nothing fits. */
const fitColumns = (
  columns: readonly { readonly kind: ColumnKind; readonly longest: number }[],
): readonly number[] | null => {
  const spare = TABLE_WIDTH - columns.reduce((sum, { kind }) => sum + LEAST_MM[kind], 0);
  if (spare < 0) return null;
  const wants = columns.map(({ kind, longest }) =>
    kind === 'context'
      ? Math.max(0, Math.min(WIDEST_CONTEXT_MM, longest * MM_PER_LETTER + 5) - LEAST_MM.context)
      : 0,
  );
  const wanted = wants.reduce((sum, want) => sum + want, 0);
  const share = wanted > spare ? spare / wanted : 1;
  const lines = columns.filter(({ kind }) => kind === 'text').length;
  const rest = lines > 0 ? (spare - wanted * share) / lines : 0;
  // Rounded down, so the sum never grows past the page.
  return columns.map(
    ({ kind }, i) =>
      Math.floor((LEAST_MM[kind] + (wants[i] ?? 0) * share + (kind === 'text' ? rest : 0)) * 10) / 10,
  );
};

const longestLine = (values: readonly string[]): number =>
  Math.max(0, ...values.flatMap((value) => value.split('\n').map((line) => line.length)));
