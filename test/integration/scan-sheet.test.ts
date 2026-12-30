import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { beforeAll, describe, expect, it } from 'vitest';
import { prepareZXingModule } from 'zxing-wasm/reader';
import type { SheetStore } from '@/application/ports';
import { scanSheet } from '@/application/scan-sheet';
import type { Box } from '@/domain/geometry';
import { parseCsv } from '@/domain/csv';
import { layoutSheet } from '@/domain/layout';
import { mealRoute } from '@/domain/meal-route';
import { buildList, draftList } from '@/domain/own-list';
import { printList } from '@/domain/print-list';
import { printSheet, type Sheet } from '@/domain/sheet';
import { renderSheetSvg } from '@/infrastructure/sheet-svg';
import { zxingCodeReader } from '@/infrastructure/zxing-code-reader';
import { photograph, type Shot, type Stroke } from './photo';

const table = {
  ...mealRoute,
  rows: mealRoute.rows.map((row) =>
    row.id === 'r8' ? { ...row, cells: { ...row.cells, delivered: true } } : row,
  ),
};
const sheet = printSheet(table, 'ABCDEFGHJK', new Date('2027-01-05T15:00:00Z'));
const storeOf = (...sheets: Sheet[]): SheetStore => ({
  find: (id) => Promise.resolve(sheets.find((candidate) => candidate.id === id) ?? null),
  save: () => Promise.resolve(),
});
const svg = renderSheetSvg(sheet);

const pen = (rowId: string, key: string): Box =>
  layoutSheet(table).cells.find((cell) => cell.rowId === rowId && cell.column.key === key)!.penArea!;
const tick = ({ x, y }: Box): Stroke => [
  { x: x + 2, y: y + 5 },
  { x: x + 4, y: y + 7 },
  { x: x + 8, y: y + 1.5 },
];
const scribble = ({ x, y }: Box): Stroke =>
  Array.from({ length: 60 }, (_, i) => ({ x: x + 4 + i * 0.7, y: y + 7 + 2.5 * Math.sin(i * 1.3) }));
const strokes = [tick(pen('r1', 'delivered')), tick(pen('r2', 'missed')), scribble(pen('r3', 'note'))];
const expected = ['r1/delivered', 'r2/missed', 'r3/note'];

const straight: Shot = {
  width: 1300,
  height: 1700,
  corners: [
    { x: 40, y: 50 },
    { x: 1260, y: 50 },
    { x: 1260, y: 1630 },
    { x: 40, y: 1630 },
  ],
};
const scan = async (shot: Shot, store = storeOf(sheet), ink: Stroke[] = strokes) =>
  scanSheet(await photograph(svg, ink, shot), zxingCodeReader, store);
const inkedIn = (result: Awaited<ReturnType<typeof scan>>) =>
  result.status === 'read' ? result.inked.map((cell) => `${cell.rowId}/${cell.column.key}`) : result.status;

beforeAll(() => {
  const wasm = readFileSync(createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm'));
  prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(wasm).buffer } });
});

describe('reading a photographed page', () => {
  it.each<[string, Shot]>([
    ['straight on', straight],
    [
      'at an angle, in uneven light, with sensor noise and soft focus',
      {
        width: 1500,
        height: 1900,
        shade: 0.45,
        noise: 12,
        blur: 0.9,
        corners: [
          { x: 210, y: 120 },
          { x: 1330, y: 230 },
          { x: 1440, y: 1770 },
          { x: 70, y: 1690 },
        ],
      },
    ],
    [
      'upside down',
      {
        ...straight,
        corners: [straight.corners[2], straight.corners[3], straight.corners[0], straight.corners[1]],
      },
    ],
    [
      'with one corner out of the frame',
      {
        ...straight,
        corners: [
          { x: -190, y: -120 },
          { x: 1260, y: 50 },
          { x: 1260, y: 1630 },
          { x: 40, y: 1630 },
        ],
      },
    ],
    ['on a page that bulges 3 mm in the middle', { ...straight, bulgeMm: 3 }],
    ['on a page that bulges 4 mm in the middle', { ...straight, bulgeMm: 4 }],
    ['with the hard shadow of a hand across it', { ...straight, shadow: 0.4, blur: 0.6 }],
    ['with one side almost dark', { ...straight, shade: 0.3 }],
    ['written in orange highlighter', { ...straight, pen: { color: '#ffb84d', widthMm: 3 } }],
    ['printed by a tired cartridge', { ...straight, toner: 0.6 }],
  ])('finds exactly the cells with ink, %s', async (_, shot) => {
    expect(inkedIn(await scan(shot))).toEqual(expected);
  });

  it('finds nothing on a page nobody wrote on, not even the box printed ticked', async () => {
    expect(inkedIn(await scan({ ...straight, noise: 12, shade: 0.5 }, storeOf(sheet), []))).toEqual([]);
  });
});

it('does not take a shadow for writing on an empty page', async () => {
  expect(inkedIn(await scan({ ...straight, shadow: 0.3, blur: 0.6 }, storeOf(sheet), []))).toEqual([]);
});

describe('refusing to guess', () => {
  it('asks for a flat page when it is bent', async () => {
    expect((await scan({ ...straight, bulgeMm: 9 })).status).toBe('not-flat');
  });

  it('says which page it does not know', async () => {
    expect(await scan(straight, storeOf())).toEqual({ status: 'unknown-sheet', sheetId: sheet.id });
  });

  it('says when there is no page in the photo', async () => {
    const photo = { width: 200, height: 200, data: new Uint8ClampedArray(200 * 200 * 4).fill(255) };
    expect(await scanSheet(photo, zxingCodeReader, storeOf(sheet))).toEqual({ status: 'no-markers' });
  });
});

it('reads the second page of somebody’s own list', async () => {
  const csv = `Tool,Returned,Condition\n${Array.from({ length: 14 }, (_, i) => `Drill ${i + 1},,`).join('\n')}`;
  const draft = draftList(parseCsv(csv));
  if ('problem' in draft) throw new Error(draft.problem);
  const kinds = ['context', 'check', 'text'] as const;
  const list = buildList('Tool loans', {
    ...draft,
    columns: draft.columns.map((column, i) => ({ ...column, use: kinds[i]! })),
  });
  if (typeof list === 'string') throw new Error(list);
  const ids = ['PAGE000001', 'PAGE000002'];
  const [first, second] = printList(list, () => ids.shift()!, new Date('2027-01-05T15:00:00Z'));
  const { penArea } = layoutSheet(second!.table).cells.find(
    (cell) => cell.rowId === 'r12' && cell.column.kind === 'check',
  )!;
  const photo = await photograph(renderSheetSvg(second!), [tick(penArea!)], straight);
  const result = await scanSheet(photo, zxingCodeReader, storeOf(first!, second!));
  expect(result).toMatchObject({ status: 'read', sheet: { id: 'PAGE000002', part: { number: 2, of: 2 } } });
  expect(inkedIn(result)).toEqual(['r12/c2']);
});
