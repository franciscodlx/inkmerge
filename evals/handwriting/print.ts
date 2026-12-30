import { writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import { renderSheetSvg } from '@/infrastructure/sheet-svg';
import { pages } from './pages';

const OUTPUT = 'evals/handwriting/pages.pdf';
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(
  `<style>@page{size:letter;margin:0}body{margin:0}svg{display:block;width:100vw;height:auto;break-after:page}svg:last-child{break-after:auto}</style>${pages.map((page) => renderSheetSvg(page)).join('')}`,
);
await writeFile(OUTPUT, await page.pdf({ preferCSSPageSize: true, printBackground: true }));
await browser.close();
process.stdout.write(`${OUTPUT}\n`);
