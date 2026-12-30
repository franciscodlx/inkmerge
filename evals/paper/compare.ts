import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { prepareZXingModule } from 'zxing-wasm/reader';
import type { ScanResult } from '@/application/scan-sheet';

/** Loads the code reader from disk: outside a browser there is no page to serve it. */
export const prepareCodes = async (): Promise<void> => {
  const wasm = await readFile(createRequire(import.meta.url).resolve('zxing-wasm/reader/zxing_reader.wasm'));
  prepareZXingModule({ overrides: { wasmBinary: new Uint8Array(wasm).buffer } });
};

export interface Comparison {
  /** Why it asked for another photo, or null when it read the page. */
  readonly refused: string | null;
  readonly missed: readonly string[];
  readonly invented: readonly string[];
  readonly asked: readonly string[];
}

/** Missed and invented cells are silent errors. A doubt that reaches a person is not. */
export const compare = (result: ScanResult, expected: ReadonlySet<string>): Comparison => {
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
