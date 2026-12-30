import { cornersOf, fitHomography, type Homography, type Match, reprojectionError } from '@/domain/geometry';
import { extract, type GrayImage, inkArea, type InkVerdict, judgeInk } from '@/domain/ink';
import { rowShift } from '@/domain/registration';
import { layoutSheet } from '@/domain/layout';
import { cellOf, type Column, type Sheet } from '@/domain/sheet';
import { type Corner, decodeMarker } from '@/domain/sheet-code';
import type { CodeReader, FoundCode, Photo, SheetStore } from './ports';

/** A pen cell with something on it, or that might have something on it. */
export interface InkedCell {
  readonly rowId: string;
  readonly column: Column;
  readonly verdict: Exclude<InkVerdict, 'blank'>;
  /** The straightened crop: the evidence a person checks the reading against. */
  readonly crop: GrayImage;
  /** Only where the pen writes. What was printed in the cell stays out of it. */
  readonly ink: GrayImage;
}

export type ScanResult =
  | {
      readonly status: 'read';
      readonly sheet: Sheet;
      readonly inked: readonly InkedCell[];
      readonly markersFound: number;
    }
  | { readonly status: 'no-markers' }
  | { readonly status: 'too-few-markers'; readonly missing: readonly Corner[] }
  | { readonly status: 'several-sheets' }
  | { readonly status: 'unknown-sheet'; readonly sheetId: string }
  | { readonly status: 'not-flat' };

/** Two codes fix the plane, but a corner far from both would be a guess: ask for three. */
const MIN_MARKERS = 3;
/** Beyond this the page is folded or curled and a crop could show the neighbouring cell. */
const MAX_ERROR_MM = 1;

export const scanSheet = async (photo: Photo, codes: CodeReader, sheets: SheetStore): Promise<ScanResult> => {
  const markers = markersIn(await codes.read(photo));
  const ids = new Set(markers.map((marker) => marker.sheetId));
  const [sheetId] = ids;
  if (sheetId === undefined) return { status: 'no-markers' };
  if (ids.size > 1) return { status: 'several-sheets' };

  const found = new Map(markers.map((marker) => [marker.corner, marker.found]));
  if (found.size < MIN_MARKERS) {
    return {
      status: 'too-few-markers',
      missing: (['A', 'B', 'C', 'D'] as const).filter((c) => !found.has(c)),
    };
  }
  const sheet = await sheets.find(sheetId);
  if (!sheet) return { status: 'unknown-sheet', sheetId };

  const layout = layoutSheet(sheet.table);
  const matches = [...found].flatMap(([corner, code]) =>
    matchCorners(cornersOf(layout.markers[corner]), code),
  );
  const pageToPhoto = fitHomography(matches);
  if (!pageToPhoto || errorInMm(pageToPhoto, matches, found) > MAX_ERROR_MM) return { status: 'not-flat' };

  const gray = toGray(photo);
  const darkest = toDarkest(photo);
  const rows = new Map(sheet.table.rows.map((row) => [row.id, row]));
  const shifts = new Map(layout.dots.map((dots) => [dots.rowId, rowShift(gray, pageToPhoto, dots)]));
  if ([...shifts.values()].includes(null)) return { status: 'not-flat' };

  const inked = layout.cells.flatMap(({ rowId, column, box, penArea }): InkedCell[] => {
    const row = rows.get(rowId);
    // A box printed already ticked carries printer ink: there is nothing the pen can add.
    const shift = shifts.get(rowId);
    if (!penArea || !row || !shift || cellOf(row, column) === true) return [];
    const verdict = judgeInk(inkArea(darkest, pageToPhoto, shift(penArea)));
    return verdict === 'blank'
      ? []
      : [
          {
            rowId,
            column,
            verdict,
            crop: extract(gray, pageToPhoto, shift(box)),
            ink: extract(gray, pageToPhoto, shift(penArea)),
          },
        ];
  });
  return { status: 'read', sheet, inked, markersFound: found.size };
};

const markersIn = (codes: readonly FoundCode[]) =>
  codes.flatMap((found) => {
    const marker = decodeMarker(found.text);
    return marker ? [{ ...marker, found }] : [];
  });

const matchCorners = (page: ReturnType<typeof cornersOf>, code: FoundCode): Match[] =>
  page.map((from, i) => ({ from, to: code.corners[i] ?? code.corners[0] }));

const errorInMm = (
  h: Homography,
  matches: readonly Match[],
  found: ReadonlyMap<Corner, FoundCode>,
): number => {
  const sides = [...found.values()].map(({ corners: [a, b] }) => Math.hypot(a.x - b.x, a.y - b.y));
  const pixelsPerMm = sides.reduce((sum, side) => sum + side, 0) / sides.length / MARKER_MM;
  return reprojectionError(h, matches) / pixelsPerMm;
};

const MARKER_MM = layoutSheet({ title: '', columns: [], rows: [] }).markers.A.width;

/** What a person would call grey: for the pictures people look at, and for the printed dots. */
const toGray = ({ width, height, data }: Photo): GrayImage => {
  const pixels = new Uint8ClampedArray(width * height);
  for (let i = 0; i < pixels.length; i++) {
    const at = i * 4;
    pixels[i] = 0.299 * (data[at] ?? 0) + 0.587 * (data[at + 1] ?? 0) + 0.114 * (data[at + 2] ?? 0);
  }
  return { width, height, pixels };
};

/** The darkest of the three colours: orange or yellow ink is nearly as bright as paper in grey, but not in blue. */
const toDarkest = ({ width, height, data }: Photo): GrayImage => {
  const pixels = new Uint8ClampedArray(width * height);
  for (let i = 0; i < pixels.length; i++) {
    const at = i * 4;
    pixels[i] = Math.min(data[at] ?? 0, data[at + 1] ?? 0, data[at + 2] ?? 0);
  }
  return { width, height, pixels };
};
