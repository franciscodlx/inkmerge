import { readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import sharp from 'sharp';
import { prepareZXingModule } from 'zxing-wasm/reader';
import type { SheetStore } from '@/application/ports';
import { scanSheet } from '@/application/scan-sheet';
import { type AskModel, bedrockReader } from '@/infrastructure/bedrock-handwriting-reader';
import { zxingCodeReader } from '@/infrastructure/zxing-code-reader';
import { museReader } from './muse';
import { pages } from './pages';
import { costPerThousand, judge, type Outcome } from './score';

/** US dollars per million tokens, standard on-demand, checked on 2026-12-29. */
const REGION = process.env.AWS_REGION ?? 'us-east-1';
const museKey = process.env.MUSE_API_KEY;
const candidates: readonly {
  readonly name: string;
  readonly price: { readonly input: number; readonly output: number };
  readonly ask: AskModel | null;
}[] = [
  {
    name: 'Nova Lite (Bedrock)',
    price: { input: 0.06, output: 0.24 },
    ask: bedrockReader(REGION, 'us.amazon.nova-lite-v1:0'),
  },
  {
    name: 'Claude Haiku 5.5 (Bedrock)',
    price: { input: 0.1, output: 0.5 },
    ask: bedrockReader(REGION, 'us.anthropic.claude-haiku-5-5'),
  },
  {
    name: 'Muse Ember 1.1 (Meta)',
    price: { input: 0.07, output: 0.35 },
    ask: museKey ? museReader(museKey, 'muse-ember-1.1') : null,
  },
];

const folder = path.resolve(process.argv[2] ?? 'evals/handwriting/photos');
const say = (line: string): boolean => process.stdout.write(`${line}\n`);

const wasm = await readFile(createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm'));
prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(wasm).buffer } });
const sheets: SheetStore = {
  find: (id) => Promise.resolve(pages.find((page) => page.id === id) ?? null),
  save: () => Promise.resolve(),
};

interface Sample {
  readonly photo: string;
  readonly expected: string;
  readonly png: Uint8Array;
}

/** The same steps as the app: find the page, straighten it, keep only the writing line. */
const samplesIn = async (photo: string): Promise<readonly Sample[]> => {
  const { data, info } = await sharp(path.join(folder, photo))
    .rotate()
    .resize(2400, 2400, { fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const result = await scanSheet(
    { width: info.width, height: info.height, data: new Uint8ClampedArray(data) },
    zxingCodeReader,
    sheets,
  );
  if (result.status !== 'read') {
    say(`${photo}: not used, ${result.status}`);
    return [];
  }
  const missed = result.sheet.table.rows.length - result.inked.length;
  say(`${photo}: ${result.inked.length} notes${missed > 0 ? `, ${missed} seen as blank` : ''}`);
  return Promise.all(
    result.inked.map(async ({ rowId, ink }) => ({
      photo,
      expected: String(result.sheet.table.rows.find((row) => row.id === rowId)?.cells.text),
      png: await sharp(Buffer.from(ink.pixels), {
        raw: { width: ink.width, height: ink.height, channels: 1 },
      })
        .png()
        .toBuffer(),
    })),
  );
};

const photos = (await readdir(folder)).filter((file) => /\.(jpe?g|png|webp)$/iu.test(file)).sort();
const samples = (await Promise.all(photos.map(samplesIn))).flat();
if (samples.length === 0) {
  say(
    'No handwriting to read. Print evals/handwriting/pages.pdf, copy the lines, and add photos (JPEG or PNG).',
  );
  process.exit(1);
}

const report = [
  '# Handwriting comparison',
  '',
  `${samples.length} notes from ${photos.length} ${photos.length === 1 ? 'photo' : 'photos'}, ${new Date().toISOString().slice(0, 10)}. Same prompt for every model.`,
  '',
  '| Model | Right | Wrong | Declined | Typical wait | Measured cost per 1,000 notes |',
  '| --- | --- | --- | --- | --- | --- |',
];
const misses: string[] = [];

for (const { name, price, ask } of candidates) {
  if (!ask) {
    report.push(`| ${name} | not run: no key | | | | |`);
    continue;
  }
  try {
    const count: Record<Outcome, number> = { right: 0, wrong: 0, declined: 0 };
    const tokens = { input: 0, output: 0 };
    const waits: number[] = [];
    // One at a time: the waits stay honest and no rate limit is reached.
    for (const { photo, expected, png } of samples) {
      const start = performance.now();
      const { note, inputTokens, outputTokens } = await ask(png);
      waits.push(performance.now() - start);
      tokens.input += inputTokens;
      tokens.output += outputTokens;
      const outcome = judge(expected, note);
      count[outcome]++;
      if (outcome !== 'right') misses.push(`| ${name} | ${photo} | ${expected} | ${note ?? '(declined)'} |`);
    }
    const typical = waits.sort((a, b) => a - b)[Math.floor(waits.length / 2)] ?? 0;
    report.push(
      `| ${name} | ${count.right} | ${count.wrong} | ${count.declined} | ${(typical / 1000).toFixed(1)} s | $${costPerThousand(tokens, price, samples.length).toFixed(3)} |`,
    );
  } catch (error) {
    report.push(`| ${name} | failed: ${error instanceof Error ? error.message : 'unknown'} | | | | |`);
  }
}
if (misses.length > 0)
  report.push(
    '',
    '## Not right',
    '',
    '| Model | Photo | Written | Answer |',
    '| --- | --- | --- | --- |',
    ...misses,
  );

const text = `${report.join('\n')}\n`;
await writeFile('evals/handwriting/REPORT.md', text);
say(`\n${text}`);
