import { parseCsv, toCsv } from '@/domain/csv';
import { type FileProblem, draftList, listAsText, type ListDraft, type Unnamed } from '@/domain/own-list';
import type { Table } from '@/domain/sheet';

/** A hundred records never come close. It stops a video from freezing the page. */
const MAX_BYTES = 2_000_000;

export const draftFromFile = async (
  file: File,
  unnamed: Unnamed,
): Promise<ListDraft | FileProblem | { readonly problem: 'not-text' }> => {
  if (file.size > MAX_BYTES) return { problem: 'not-text' };
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Excel workbooks are ZIP files, and nothing that is text contains a zero.
  if (bytes.includes(0)) return { problem: 'not-text' };
  return draftList(parseCsv(decode(bytes)), unnamed);
};

/** Older Excel saves CSV in the Windows alphabet, where every accent would break as UTF-8. */
const decode = (bytes: Uint8Array): string => {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
};

export const downloadCsv = (table: Table, answers: { readonly yes: string; readonly no: string }): void => {
  const link = document.createElement('a');
  // The mark at the start tells Excel that accents are UTF-8.
  link.href = URL.createObjectURL(
    new Blob([`\uFEFF${toCsv(listAsText(table, answers))}`], { type: 'text/csv;charset=utf-8' }),
  );
  link.download = `${table.title.replace(/[^\p{L}\p{N}]+/gu, '-')}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
};
