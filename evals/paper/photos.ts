import { execFile } from 'node:child_process';
import { mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';
import type { Photo } from '@/application/ports';
import { scanSheet } from '@/application/scan-sheet';
import { zxingCodeReader } from '@/infrastructure/zxing-code-reader';
import { compare, prepareCodes } from './compare';
import { testPages } from './pages';

/** Reads real photographs with the app's own reader. Another folder can be given, to try the tool itself. */
const FOLDER = process.argv[2] ?? 'evals/paper/photos';
const REPORT = process.argv[2] ? path.join(FOLDER, 'REAL.md') : 'evals/paper/REAL.md';
/** The same limit as in the browser. See browser-photo.ts. */
const LONGEST_SIDE = 2400;

const run = promisify(execFile);
const scratch = await mkdtemp(path.join(tmpdir(), 'inkmerge-'));

const load = async (name: string): Promise<Photo> => {
  let file = path.join(FOLDER, name);
  if (/\.hei[cf]$/iu.test(name)) {
    // iPhones save HEIC. A browser on that phone sends JPEG; here macOS converts it.
    const converted = path.join(scratch, `${name}.jpg`);
    await run('sips', ['-s', 'format', 'jpeg', file, '--out', converted]);
    file = converted;
  }
  const { data, info } = await sharp(file)
    .rotate()
    .resize(LONGEST_SIDE, LONGEST_SIDE, { fit: 'inside', withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return { width: info.width, height: info.height, data: new Uint8ClampedArray(data) };
};

const pages = new Map(testPages.map((page) => [page.sheet.id, page]));
const sheets = {
  find: (id: string) => Promise.resolve(pages.get(id)?.sheet ?? null),
  save: () => Promise.resolve(),
};

await prepareCodes();
const names = (await readdir(FOLDER)).filter((name) => /\.(?:jpe?g|png|hei[cf])$/iu.test(name)).sort();
if (names.length === 0) throw new Error(`There are no photos in ${FOLDER}. See evals/paper/README.md.`);

const totals = { read: 0, refused: 0, failed: 0, cells: 0, missed: 0, invented: 0, asked: 0 };
const rows: string[] = [];
for (const name of names) {
  try {
    const result = await scanSheet(await load(name), zxingCodeReader, sheets);
    const id = result.status === 'read' ? result.sheet.id : null;
    const written = new Set(Object.keys((id && pages.get(id)?.write) || {}));
    const { refused, missed, invented, asked } = compare(result, written);
    totals[refused ? 'refused' : 'read']++;
    if (!refused) totals.cells += written.size;
    totals.missed += missed.length;
    totals.invented += invented.length;
    totals.asked += asked.length;
    const outcome = refused ? `asks for another photo (${refused})` : `read ${id ?? ''}`;
    rows.push(
      `| ${name} | ${outcome} | ${missed.join(', ')} | ${invented.join(', ')} | ${asked.join(', ')} |`,
    );
  } catch {
    totals.failed++;
    rows.push(`| ${name} | could not be opened | | | |`);
  }
}
await rm(scratch, { recursive: true });

const report = `# Real paper

Made by \`pnpm eval:photos\` from ${names.length} photographs of printed pages, written on by hand. The photographs stay out of the repository. "Missed" and "invented" are silent errors: nobody is told.

| Read | Asks for another photo | Could not be opened | Written cells | Missed | Invented | A person is asked about |
| --- | --- | --- | --- | --- | --- | --- |
| ${totals.read} | ${totals.refused} | ${totals.failed} | ${totals.cells} | ${totals.missed} | ${totals.invented} | ${totals.asked} |

| Photo | Result | Missed | Invented | Asks a person |
| --- | --- | --- | --- | --- |
${rows.join('\n')}
`;
await writeFile(REPORT, report);
process.stdout.write(report);
