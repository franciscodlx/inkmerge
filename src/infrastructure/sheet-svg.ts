import qrcode from 'qrcode-generator';
import type { Box } from '@/domain/geometry';
import { layoutSheet, PAGE, ROW_DOT } from '@/domain/layout';
import { type CellValue, cellOf, type Sheet } from '@/domain/sheet';
import { CORNERS, encodeMarker } from '@/domain/sheet-code';

const FONT = 'font-family="Helvetica, Arial, sans-serif"';
/** Printed values stay well above the ink threshold, so toner is never taken for a pen. */
const FRAME = '#8a8f98';
const TEXT_PADDING = 2;
/** What fits between the two top codes at the size of the title. */
const TITLE_LETTERS = 48;

export interface PaperWords {
  readonly locale: string;
  readonly page: string;
  readonly of: string;
  readonly code: string;
  readonly printed: string;
  readonly instruction: string;
}

const ENGLISH: PaperWords = {
  locale: 'en-US',
  page: 'Page',
  of: 'of',
  code: 'code',
  printed: 'printed',
  instruction: 'Tick a box or write below the dotted line. Leave the rest blank.',
};

/** The page to print, in millimetres. Pure text output: the same bytes in a browser, a test or a server. */
export const renderSheetSvg = (sheet: Sheet, words: PaperWords = ENGLISH): string => {
  const layout = layoutSheet(sheet.table);
  const rows = new Map(sheet.table.rows.map((row) => [row.id, row]));
  const printed = new Date(sheet.printedAt).toLocaleString(words.locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'UTC',
  });
  const parts = [
    `<rect width="${PAGE.width}" height="${PAGE.height}" fill="#fff"/>`,
    ...CORNERS.map((corner) => qr(encodeMarker({ sheetId: sheet.id, corner }), layout.markers[corner])),
    text(wrap(sheet.table.title, TITLE_LETTERS * 1.65, 1)[0] ?? '', 36, 20, 6, 'font-weight="700"'),
    text(
      `${words.page} ${sheet.part ? `${sheet.part.number} ${words.of} ${sheet.part.of}, ${words.code} ` : ''}${sheet.id}, ${words.printed} ${printed} UTC`,
      36,
      26.5,
      3.2,
    ),
    text(words.instruction, 36, 33, 3.6),
    ...layout.headers.flatMap(({ column, box }) => [
      `<rect ${place(box)} fill="#fff" stroke="${FRAME}" stroke-width=".3"/>`,
      ...wrap(column.title, box.width - 2 * TEXT_PADDING, 2).map((line, i, { length }) =>
        text(line, box.x + TEXT_PADDING, box.y + (length === 1 ? 6 : 4 + i * 3.8), 3.4, 'font-weight="700"'),
      ),
    ]),
    ...layout.dots.flatMap(({ left, right }) =>
      [left, right].map(({ x, y }) => `<circle cx="${x}" cy="${y}" r="${ROW_DOT.radius}" fill="#000"/>`),
    ),
    ...layout.cells.flatMap(({ rowId, column, box, penArea }) => {
      const row = rows.get(rowId);
      const value: CellValue = row ? cellOf(row, column) : '';
      const frame = `<rect ${place(box)} fill="none" stroke="${FRAME}" stroke-width=".3"/>`;
      if (column.kind === 'check' && penArea) return [frame, checkbox(penArea, value === true)];
      const lines = wrap(String(value), box.width - 2 * TEXT_PADDING, column.kind === 'text' ? 1 : 3);
      const written = lines.map((line, i) =>
        text(
          line,
          box.x + TEXT_PADDING,
          box.y + 4.4 + i * 5,
          3.3,
          column === sheet.table.columns[0] && i === 0 ? 'font-weight="700"' : '',
        ),
      );
      const guide = penArea
        ? `<path d="M${penArea.x} ${penArea.y}h${penArea.width}" stroke="${FRAME}" stroke-width=".2" stroke-dasharray=".6 1"/>`
        : '';
      return [frame, guide, ...written];
    }),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PAGE.width} ${PAGE.height}" width="${PAGE.width}mm" height="${PAGE.height}mm">${parts.join('')}</svg>`;
};

const place = ({ x, y, width, height }: Box): string =>
  `x="${x}" y="${y}" width="${width}" height="${height}"`;

const text = (content: string, x: number, y: number, size: number, extra = ''): string =>
  `<text x="${x}" y="${y}" font-size="${size}" ${FONT} fill="#14182b" ${extra}>${escape(content)}</text>`;

const checkbox = (box: Box, ticked: boolean): string =>
  `<rect ${place(box)} fill="${ticked ? '#14182b' : '#fff'}" stroke="#14182b" stroke-width=".4"/>` +
  (ticked
    ? `<path d="M${box.x + 2} ${box.y + 4.8}l2 2 3.4-4.4" fill="none" stroke="#fff" stroke-width="1"/>`
    : '');

const qr = (content: string, box: Box): string => {
  const code = qrcode(1, 'M');
  code.addData(content, 'Alphanumeric');
  code.make();
  const count = code.getModuleCount();
  const size = box.width / count;
  let path = '';
  for (let row = 0; row < count; row++) {
    for (let column = 0; column < count; column++) {
      if (code.isDark(row, column)) {
        path += `M${(box.x + column * size).toFixed(3)} ${(box.y + row * size).toFixed(3)}h${size.toFixed(3)}v${size.toFixed(3)}h-${size.toFixed(3)}z`;
      }
    }
  }
  return `<path d="${path}" fill="#000"/>`;
};

/** Helvetica averages about half its size per character: close enough to keep text inside its cell. */
const wrap = (content: string, widthMm: number, maxLines: number): string[] => {
  const perLine = Math.floor(widthMm / 1.65);
  const lines: string[] = [];
  for (const paragraph of content.split('\n')) {
    let line = '';
    for (const word of paragraph.split(' ')) {
      const next = line ? `${line} ${word}` : word;
      if (next.length <= perLine) line = next;
      else {
        if (line) lines.push(line);
        line = word.length > perLine ? `${word.slice(0, perLine - 1)}…` : word;
      }
    }
    if (line) lines.push(line);
  }
  if (lines.length <= maxLines) return lines;
  return [...lines.slice(0, maxLines - 1), `${(lines[maxLines - 1] ?? '').slice(0, perLine - 1)}…`];
};

const escape = (content: string): string =>
  content.replace(/[&<>"]/gu, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
