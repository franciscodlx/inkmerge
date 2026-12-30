import qrcode from 'qrcode-generator';
import { MAX_ROWS } from '@/domain/layout';
import type { Sheet } from '@/domain/sheet';
import { parseSheet } from './sheet-json';
import { renderSheetSvg } from './sheet-svg';

/** Beyond this the code gets too dense for a phone to read from a screen. */
const LONGEST_LINK = 1200;
/** Far more than a page holds. It stops a small link from unpacking into something huge. */
const MOST_BYTES = 64_000;

/**
 * A page inside a link, after the #: browsers do not send that part, so no server sees it.
 * Null when the page says too much to fit in a code.
 */
export const pageLink = async (origin: string, sheet: Sheet): Promise<string | null> => {
  const bytes = await squeezed(JSON.stringify(sheet));
  const code = btoa(String.fromCharCode(...bytes)).replace(
    /[+/=]/gu,
    (c) => ({ '+': '-', '/': '_' })[c] ?? '',
  );
  const link = `${origin}/#page=${code}`;
  return link.length <= LONGEST_LINK ? link : null;
};

/** Anybody can write a link, so this trusts nothing in it. Null when it does not hold a page we could print. */
export const pageFromHash = async (hash: string): Promise<Sheet | null> => {
  const code = /^#page=([\w-]+)$/u.exec(hash)?.[1];
  if (!code || code.length > LONGEST_LINK) return null;
  try {
    const packed = atob(code.replace(/-/gu, '+').replace(/_/gu, '/'));
    const sheet = parseSheet(JSON.parse(await unpacked(Uint8Array.from(packed, (c) => c.charCodeAt(0)))));
    if (!/^[0-9A-HJKMNP-TV-Z]{10}$/u.test(sheet.id)) return null;
    if (sheet.table.rows.length === 0 || sheet.table.rows.length > MAX_ROWS) return null;
    renderSheetSvg(sheet);
    return sheet;
  } catch {
    return null;
  }
};

/** The link as the path of a square code, one unit for each module. */
export const linkCode = (link: string): { readonly size: number; readonly path: string } => {
  const code = qrcode(0, 'L');
  code.addData(link, 'Byte');
  code.make();
  const size = code.getModuleCount();
  let path = '';
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) if (code.isDark(y, x)) path += `M${x} ${y}h1v1h-1z`;
  }
  return { size, path };
};

const squeezed = async (text: string): Promise<Uint8Array> => {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
};

const unpacked = async (bytes: Uint8Array<ArrayBuffer>): Promise<string> => {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let text = '';
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    total += value.length;
    if (total > MOST_BYTES) {
      await reader.cancel();
      throw new RangeError('Too large for a page');
    }
    text += decoder.decode(value, { stream: true });
  }
};
