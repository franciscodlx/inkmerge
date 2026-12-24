import type { SheetStore } from '@/application/ports';
import type { Sheet } from '@/domain/sheet';

const KEY = 'inkmerge.sheets';
const KEEP = 20;

/** Keeps printed copies on this device. A shared store takes its place once teams can sign in. */
export const browserSheetStore: SheetStore = {
  find(id) {
    return Promise.resolve(readAll().find((sheet) => sheet.id === id) ?? null);
  },
  save(sheet) {
    const others = readAll().filter((candidate) => candidate.id !== sheet.id);
    localStorage.setItem(KEY, JSON.stringify([sheet, ...others].slice(0, KEEP)));
    return Promise.resolve();
  },
};

const readAll = (): Sheet[] => {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(stored) ? (stored as Sheet[]) : [];
  } catch {
    return [];
  }
};
