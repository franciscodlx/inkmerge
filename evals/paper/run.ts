import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { prepareZXingModule } from 'zxing-wasm/reader';
import { scanSheet } from '@/application/scan-sheet';
import type { Box, Point } from '@/domain/geometry';
import { layoutSheet } from '@/domain/layout';
import { mealRoute } from '@/domain/meal-route';
import { printSheet } from '@/domain/sheet';
import { renderSheetSvg } from '@/infrastructure/sheet-svg';
import { zxingCodeReader } from '@/infrastructure/zxing-code-reader';
import { photograph, type Shot, type Stroke } from '../../test/integration/photo';

/** Simulated photos, from ordinary to hopeless. They find weak spots; they do not replace real paper. */
const sheet = printSheet(mealRoute, 'ABCDEFGHJK', new Date('2027-01-05T15:00:00Z'));
const svg = renderSheetSvg(sheet);
const cells = layoutSheet(sheet.table).cells;
const pen = (rowId: string, key: string): Box => {
  const area = cells.find((cell) => cell.rowId === rowId && cell.column.key === key)?.penArea;
  if (!area) throw new Error(`Nobody writes on ${rowId}/${key}`);
  return area;
};
const line = ({ x, y }: Box, ...points: readonly (readonly [number, number])[]): Stroke =>
  points.map(([dx, dy]): Point => ({ x: x + dx, y: y + dy }));

const written: readonly (readonly [string, readonly Stroke[]])[] = [
  ['r1/delivered', [line(pen('r1', 'delivered'), [2, 5], [4, 7], [8, 1.5])]],
  ['r2/missed', [line(pen('r2', 'missed'), [2, 2], [7, 7]), line(pen('r2', 'missed'), [7, 2], [2, 7])]],
  // A small, careful tick.
  ['r3/delivered', [line(pen('r3', 'delivered'), [3, 4.5], [4, 5.5], [6, 3])]],
  // A hurried tick that leaves its box by the top.
  ['r5/delivered', [line(pen('r5', 'delivered'), [1.5, 5], [4, 7.5], [11, -3])]],
  // A short note ("ok") and a long one.
  [
    'r4/note',
    [
      line(pen('r4', 'note'), [4, 7], [5, 5], [6, 7], [5, 9], [4, 7]),
      line(pen('r4', 'note'), [8, 4], [8, 9], [10, 6], [8, 7], [10, 9]),
    ],
  ],
  [
    'r6/note',
    [
      Array.from({ length: 60 }, (_, i) => ({
        x: pen('r6', 'note').x + 4 + i * 0.7,
        y: pen('r6', 'note').y + 7 + 2.5 * Math.sin(i * 1.3),
      })),
    ],
  ],
];
const truth = new Set(written.map(([cell]) => cell));
const strokes = written.flatMap(([, lines]) => lines);

const corners = (scale: number, tilt = 0): Shot['corners'] => [
  { x: (60 + tilt) * scale, y: 60 * scale },
  { x: (1240 - tilt) * scale, y: (60 + tilt) * scale },
  { x: 1250 * scale, y: 1640 * scale },
  { x: 50 * scale, y: (1640 - tilt / 2) * scale },
];
const ordinary: Shot = { width: 1300, height: 1700, corners: corners(1, 60), noise: 6, blur: 0.6, jpeg: 85 };
const sized = (scale: number): Shot => ({
  ...ordinary,
  width: 1300 * scale,
  height: 1700 * scale,
  corners: corners(scale, 60),
});

const shots: readonly (readonly [string, Shot])[] = [
  ['ordinary phone photo', ordinary],
  ['black ballpoint, 0.4 mm', { ...ordinary, pen: { color: '#222222', widthMm: 0.4 } }],
  ['pale blue ballpoint, 0.4 mm', { ...ordinary, pen: { color: '#6f86cc', widthMm: 0.4 } }],
  ['pencil, 0.5 mm', { ...ordinary, pen: { color: '#8a8a8a', widthMm: 0.5 } }],
  ['faint pencil, 0.4 mm', { ...ordinary, pen: { color: '#b0b0b0', widthMm: 0.4 } }],
  ['red pen, 0.5 mm', { ...ordinary, pen: { color: '#d8342c', widthMm: 0.5 } }],
  ['green gel pen, 0.5 mm', { ...ordinary, pen: { color: '#2f9e55', widthMm: 0.5 } }],
  ['orange highlighter, 3 mm', { ...ordinary, pen: { color: '#ffb84d', widthMm: 3 } }],
  ['marker, 1.5 mm', { ...ordinary, pen: { color: '#111111', widthMm: 1.5 } }],
  ['soft shadow, 60% light', { ...ordinary, shadow: 0.6 }],
  ['hard shadow, 40% light', { ...ordinary, shadow: 0.4 }],
  ['very hard shadow, 25% light', { ...ordinary, shadow: 0.25 }],
  ['one side dark, 30% light', { ...ordinary, shade: 0.3 }],
  ['blur 1.5 px', { ...ordinary, blur: 1.5 }],
  ['blur 2.5 px', { ...ordinary, blur: 2.5 }],
  ['blur 4 px', { ...ordinary, blur: 4 }],
  ['night, heavy noise', { ...ordinary, noise: 45, shade: 0.5 }],
  ['sent through chat, JPEG 40', { ...ordinary, jpeg: 40 }],
  ['sent through chat, JPEG 15', { ...ordinary, jpeg: 15 }],
  ['small, 4.5 px per mm', sized(0.75)],
  ['tiny, 3 px per mm', sized(0.5)],
  [
    'steep angle',
    {
      ...ordinary,
      corners: [
        { x: 300, y: 300 },
        { x: 1000, y: 300 },
        { x: 1280, y: 1650 },
        { x: 20, y: 1650 },
      ],
    },
  ],
  ['tired cartridge, 60%', { ...ordinary, toner: 0.6 }],
  ['almost empty cartridge, 40%', { ...ordinary, toner: 0.4 }],
  ['bulge 4 mm', { ...ordinary, bulgeMm: 4 }],
  ['bulge 6 mm', { ...ordinary, bulgeMm: 6 }],
  [
    'shadow, pale pen and chat JPEG',
    { ...ordinary, shadow: 0.5, jpeg: 40, pen: { color: '#6f86cc', widthMm: 0.4 } },
  ],
];

const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
const PENS = ['#222222', '#1f3fa8', '#6f86cc', '#8a8a8a', '#d8342c', '#2f9e55', '#ff8c1a'];

/** Several problems at once, drawn at random. Nothing was tuned on these. Every fourth page has no writing. */
const mixed = (seed: number): Shot => {
  const random = seeded(seed * 7919);
  const between = (from: number, to: number): number => from + (to - from) * random();
  const scale = between(0.7, 1.15);
  const move = (x: number, y: number): Point => ({
    x: (x + between(-45, 90) * (x < 650 ? 1 : -1)) * scale,
    y: (y + between(-40, 90) * (y < 850 ? 1 : -1)) * scale,
  });
  return {
    width: Math.round(1300 * scale),
    height: Math.round(1700 * scale),
    corners: [move(60, 60), move(1240, 60), move(1240, 1640), move(60, 1640)],
    shade: between(0.4, 1),
    shadow: random() < 0.5 ? between(0.35, 0.9) : 1,
    noise: between(2, 25),
    blur: between(0.4, 1.6),
    jpeg: Math.round(between(30, 95)),
    toner: between(0.6, 1),
    bulgeMm: between(-4, 4),
    pen: { color: PENS[Math.floor(random() * PENS.length)] ?? '#222222', widthMm: between(0.35, 1.2) },
  };
};
const MIXED = 60;

const wasm = await readFile(createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm'));
prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(wasm).buffer } });
const sheets = { find: () => Promise.resolve(sheet), save: () => Promise.resolve() };

const look = async (shot: Shot, ink: readonly Stroke[], expected: ReadonlySet<string>) => {
  const result = await scanSheet(await photograph(svg, ink, shot), zxingCodeReader, sheets);
  if (result.status !== 'read') return { refused: result.status, missed: [], invented: [], asked: [] };
  const seen = new Map(result.inked.map((cell) => [`${cell.rowId}/${cell.column.key}`, cell.verdict]));
  return {
    refused: null,
    missed: [...expected].filter((cell) => !seen.has(cell)),
    invented: [...seen]
      .filter(([cell, verdict]) => !expected.has(cell) && verdict === 'marked')
      .map(([cell]) => cell),
    asked: [...seen].filter(([, verdict]) => verdict === 'unsure').map(([cell]) => cell),
  };
};

let silent = 0;
const rows: string[] = [];
for (const [name, shot] of shots) {
  const { refused, missed, invented, asked } = await look(shot, strokes, truth);
  silent += missed.length + invented.length;
  const outcome = refused ? `asks for another photo (${refused})` : 'read';
  rows.push(`| ${name} | ${outcome} | ${missed.join(', ')} | ${invented.join(', ')} | ${asked.join(', ')} |`);
}

const totals = { read: 0, refused: 0, missed: 0, invented: 0, asked: 0 };
const wrong: string[] = [];
for (let seed = 1; seed <= MIXED; seed++) {
  const blank = seed % 4 === 0;
  const { refused, missed, invented, asked } = await look(
    mixed(seed),
    blank ? [] : strokes,
    blank ? new Set() : truth,
  );
  totals[refused ? 'refused' : 'read']++;
  totals.missed += missed.length;
  totals.invented += invented.length;
  totals.asked += asked.length;
  if (missed.length + invented.length)
    wrong.push(
      `- Seed ${seed}: missed ${missed.join(', ') || 'nothing'}; invented ${invented.join(', ') || 'nothing'}. \`${JSON.stringify(mixed(seed))}\``,
    );
}

const report = `# Simulated paper

Made by \`pnpm eval:paper\`. One page with ${truth.size} written cells out of ${cells.filter((cell) => cell.penArea).length}, photographed by a simulator. "Missed" and "invented" are silent errors: nobody is told. Asking a person, or for another photo, is not an error.

These photos find weak spots. They say nothing certain about real paper.

## One problem at a time

Used to tune the reader. Silent errors: **${silent}** in ${shots.length} photos.

| Photo | Result | Missed | Invented | Asks a person |
| --- | --- | --- | --- | --- |
${rows.join('\n')}

## Several problems at once

${MIXED} photos with random light, shadow, focus, noise, compression, pen, toner, angle and curl. Every fourth page has no writing.

| Read | Asks for another photo | Cells missed | Cells invented | Cells a person is asked about |
| --- | --- | --- | --- | --- |
| ${totals.read} | ${totals.refused} | ${totals.missed} | ${totals.invented} | ${totals.asked} |

${wrong.join('\n')}
`;
await writeFile('evals/paper/REPORT.md', report);
process.stdout.write(report);
