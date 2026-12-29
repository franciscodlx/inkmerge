import type { Space } from '@/application/ports';
import { applyWrites } from '@/domain/cell-write';
import { mealRoute } from '@/domain/meal-route';
import { parseSheet, parseTable } from './sheet-json';

const RECORDS = 'inkmerge.records';
const SHEETS = 'inkmerge.sheets';
const KEEP = 20;

/** The demo: everything stays in this browser, so nobody needs an account and no visitor sees another. */
export const browserSpace: Space = {
  id: 'demo',
  records: {
    load: () => Promise.resolve(readTable()),
    write(writes) {
      const { table, moved } = applyWrites(readTable(), writes);
      if (moved.length === 0) localStorage.setItem(RECORDS, JSON.stringify(table));
      return Promise.resolve(moved);
    },
  },
  handwriting: null,
  sheets: {
    find: (id) => Promise.resolve(readSheets().find((sheet) => sheet.id === id) ?? null),
    save(sheet) {
      const others = readSheets().filter((candidate) => candidate.id !== sheet.id);
      localStorage.setItem(SHEETS, JSON.stringify([sheet, ...others].slice(0, KEEP)));
      return Promise.resolve();
    },
  },
};

export const resetBrowserSpace = (): void => {
  localStorage.removeItem(RECORDS);
  localStorage.removeItem(SHEETS);
};

const readTable = () => read(RECORDS, parseTable) ?? mealRoute;

const readSheets = () =>
  read(SHEETS, (json) => (Array.isArray(json) ? json.map((sheet) => parseSheet(sheet)) : [])) ?? [];

/** What an older version stored, or somebody edited by hand, counts as nothing stored. */
const read = <T>(key: string, parse: (json: unknown) => T): T | null => {
  const stored = localStorage.getItem(key);
  if (stored === null) return null;
  try {
    return parse(JSON.parse(stored));
  } catch {
    return null;
  }
};
