import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { layoutSheet } from '@/domain/layout';
import { renderSheetSvg } from '@/infrastructure/sheet-svg';
import { type TestPage, testPages } from './pages';

/** The page as it should look once somebody has written on it. */
const filled = ({ sheet, write }: TestPage): string => {
  const ink = layoutSheet(sheet.table).cells.flatMap(({ rowId, column, penArea }) => {
    const words = write[`${rowId}/${column.key}`];
    if (!words || !penArea) return [];
    const { x, y, height } = penArea;
    return column.kind === 'check'
      ? `<path d="M${x + 2} ${y + 5}l2 2 4-5.5" fill="none" stroke="#1f3fa8" stroke-width=".9"/>`
      : `<text x="${x + 2}" y="${y + height - 3}" font-size="4.6" font-family="Bradley Hand, cursive" fill="#1f3fa8">${words}</text>`;
  });
  return renderSheetSvg(sheet).replace('</svg>', `${ink.join('')}</svg>`);
};

const guide = `<main><h1>Write this on the three pages that follow</h1>
<p>Use an ordinary pen. Leave everything else blank. The third page has nothing on it, on purpose.</p>
<div>${testPages
  .filter(({ write }) => Object.keys(write).length > 0)
  .map((page) => `<figure>${filled(page)}<figcaption>${page.sheet.id}</figcaption></figure>`)
  .join('')}</div></main>`;

const OUTPUT = 'evals/paper/pages.pdf';
const browser = await chromium.launch();
const tab = await browser.newPage();
await tab.setContent(`<style>
@page{size:letter;margin:0} body{margin:0;font-family:Helvetica,sans-serif}
main{box-sizing:border-box;height:279mm;padding:12mm;break-after:page} h1{font-size:18pt;margin:0}
main div{display:grid;grid-template-columns:1fr 1fr;gap:4mm} figure{margin:0} figcaption{text-align:center}
figure svg{width:100%;height:auto;border:.3mm solid #8a8f98}
.sheet{display:block;width:100vw;height:auto;break-after:page} .sheet:last-child{break-after:auto}
</style>${guide}${testPages.map(({ sheet }) => renderSheetSvg(sheet).replace('<svg ', '<svg class="sheet" ')).join('')}`);
await writeFile(OUTPUT, await tab.pdf({ preferCSSPageSize: true, printBackground: true }));
await browser.close();
process.stdout.write(`${OUTPUT}\n`);
