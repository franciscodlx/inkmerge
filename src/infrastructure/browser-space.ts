import type { Space } from '@/application/ports';
import { applyWrites } from '@/domain/cell-write';
import { type MergeEntry, undoChanges } from '@/domain/history';
import { mealRoute } from '@/domain/meal-route';
import type { Sheet, Table } from '@/domain/sheet';
import { parseMerge, parseSheet, parseTable } from './sheet-json';

const RECORDS = 'inkmerge.records';
const SHEETS = 'inkmerge.sheets';
const MERGES = 'inkmerge.merges';
const KEEP = 60;
/** Fewer than a team keeps: a browser gives each site about 5 MB. */
const MERGES_KEPT = 20;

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
  history: {
    recent: (limit) => Promise.resolve(readMerges().slice(0, limit)),
    merge(sheetId, changes) {
      const { table, moved } = applyWrites(readTable(), changes);
      if (moved.length === 0 && changes.length > 0) {
        const entry: MergeEntry = {
          id: crypto.randomUUID(),
          sheetId,
          mergedAt: new Date().toISOString(),
          by: null,
          changes,
          undone: null,
        };
        // History first: if there is no room for it, the records stay as they were.
        localStorage.setItem(MERGES, JSON.stringify([entry, ...readMerges()].slice(0, MERGES_KEPT)));
        localStorage.setItem(RECORDS, JSON.stringify(table));
      }
      return Promise.resolve(moved);
    },
    undo(id) {
      const merges = readMerges();
      const entry = merges.find((merge) => merge.id === id);
      if (!entry || entry.undone) return Promise.resolve(null);
      const { table, kept } = undoChanges(readTable(), entry.changes);
      const undone = { at: new Date().toISOString(), by: null, kept };
      localStorage.setItem(
        MERGES,
        JSON.stringify(merges.map((merge) => (merge.id === id ? { ...merge, undone } : merge))),
      );
      localStorage.setItem(RECORDS, JSON.stringify(table));
      return Promise.resolve(kept);
    },
  },
  sheets: {
    find: (id) => Promise.resolve(readSheets().find((sheet) => sheet.id === id) ?? null),
    save(sheets) {
      localStorage.setItem(SHEETS, JSON.stringify([...sheets, ...readSheets()].slice(0, KEEP)));
      return Promise.resolve();
    },
  },
};

export const resetBrowserSpace = (): void => {
  for (const key of [RECORDS, SHEETS, MERGES]) localStorage.removeItem(key);
};

/** Replaces the list in this browser. Its pages go too: their rows have the same names as the new ones. */
export const startBrowserList = (table: Table): void => {
  localStorage.removeItem(SHEETS);
  localStorage.removeItem(MERGES);
  localStorage.setItem(RECORDS, JSON.stringify(table));
};

/** Whether opening something else would erase anybody's work. */
export const browserHasWork = (): boolean =>
  [RECORDS, SHEETS, MERGES].some((key) => localStorage.getItem(key) !== null);

/** Starts again from a page printed on another device: its rows, as they were on paper. */
export const openBrowserPage = (sheet: Sheet): void => {
  startBrowserList(sheet.table);
  localStorage.setItem(SHEETS, JSON.stringify([sheet]));
};

const readTable = () => read(RECORDS, parseTable) ?? mealRoute;

const readMerges = () =>
  read(MERGES, (json) => (Array.isArray(json) ? json.map((merge) => parseMerge(merge)) : [])) ?? [];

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
