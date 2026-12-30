const DELIMITERS = [',', ';', '\t'] as const;

/** Reads CSV the way spreadsheets write it: quotes, line breaks inside quotes, and `;` or tabs in many countries. */
export const parseCsv = (source: string): readonly (readonly string[])[] => {
  const text = source.replace(/^\uFEFF/u, '').replace(/\r\n?/gu, '\n');
  const delimiter = delimiterOf(text);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const endCell = (): void => {
    row.push(clean(cell));
    cell = '';
  };
  const endRow = (): void => {
    endCell();
    if (row.some(Boolean)) rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const char = text.charAt(i);
    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (char === '"' && cell.trim() === '') {
      cell = '';
      quoted = true;
    } else if (char === delimiter) endCell();
    else if (char === '\n') endRow();
    else cell += char;
  }
  endRow();
  return rows;
};

export const toCsv = (rows: readonly (readonly string[])[]): string =>
  rows.map((row) => `${row.map((cell) => quote(harmless(cell))).join(',')}\r\n`).join('');

/** Whichever separator appears most in the first line, not counting what is inside quotes. */
const delimiterOf = (text: string): string => {
  const line = text.replace(/"[^"]*"/gu, '').split('\n', 1)[0] ?? '';
  const uses = (delimiter: string): number => line.split(delimiter).length;
  return DELIMITERS.reduce((best, next) => (uses(next) > uses(best) ? next : best));
};

/** Control characters would break the printed page and Postgres. Line breaks inside a cell are fine. */
const clean = (cell: string): string => cell.replace(/[^\P{Cc}\n]/gu, ' ').trim();

const quote = (cell: string): string => (/[",;\t\n]/u.test(cell) ? `"${cell.replaceAll('"', '""')}"` : cell);

/** A spreadsheet runs a cell that starts like a formula. Phone numbers and amounts may start with + or -. */
const harmless = (cell: string): string =>
  /^[=+\-@]/u.test(cell) && !/^[+-][\d\s().,-]+$/u.test(cell) ? `'${cell}` : cell;
