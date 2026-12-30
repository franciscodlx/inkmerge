import type { Box, Homography, Point } from './geometry';
import { extract, type GrayImage, PIXELS_PER_MM, WIDEST_MARK_MM } from './ink';
import { ROW_DOT, type RowDots } from './layout';
import { againstPaper } from './paper';

/** How far a dot may stray before the page counts as folded. Further out is the table's own frame. */
const SEARCH_MM = 4.5;
/** Darker than the grey frame and than pen strokes in ordinary light: only printed black passes. */
const BLACK_RATIO = 0.45;
const DOT_AREA_MM2 = Math.PI * ROW_DOT.radius ** 2;

/**
 * Finds a row's two printed dots and returns the correction for boxes in that row, or null when neither is
 * where a flat page would have it. One dot is enough: the other may be outside the photo.
 */
export const rowShift = (
  photo: GrayImage,
  pageToPhoto: Homography,
  dots: RowDots,
): ((box: Box) => Box) | null => {
  const left = strayOf(photo, pageToPhoto, dots.left);
  const right = strayOf(photo, pageToPhoto, dots.right);
  const from = left ?? right;
  const to = right ?? left;
  if (!from || !to) return null;
  const span = dots.right.x - dots.left.x;
  return (box) => {
    const t = (box.x + box.width / 2 - dots.left.x) / span;
    return { ...box, x: box.x + from.x + (to.x - from.x) * t, y: box.y + from.y + (to.y - from.y) * t };
  };
};

const strayOf = (photo: GrayImage, pageToPhoto: Homography, dot: Point): Point | null => {
  const window = {
    x: dot.x - SEARCH_MM,
    y: dot.y - SEARCH_MM,
    width: 2 * SEARCH_MM,
    height: 2 * SEARCH_MM,
  };
  const patch = extract(photo, pageToPhoto, window);
  const { width, height } = patch;
  const tone = againstPaper(patch, WIDEST_MARK_MM * PIXELS_PER_MM);
  const strays = blobsIn(
    tone.map((value) => (value < BLACK_RATIO ? 1 : 0)),
    width,
    height,
  )
    .filter(({ area, cut }) => {
      const mm2 = area / PIXELS_PER_MM ** 2;
      // Half a dot at the edge of the window would put its middle in the wrong place.
      return !cut && mm2 > DOT_AREA_MM2 * 0.5 && mm2 < DOT_AREA_MM2 * 1.6;
    })
    .map(({ x, y }) => ({ x: x / PIXELS_PER_MM - SEARCH_MM, y: y / PIXELS_PER_MM - SEARCH_MM }));
  return strays.length === 1 ? (strays[0] ?? null) : null;
};

interface Blob {
  readonly area: number;
  /** Its middle, in pixels. */
  readonly x: number;
  readonly y: number;
  /** Whether it runs off the edge. */
  readonly cut: boolean;
}

/** Groups of touching pixels. Clears `mask` as it goes. */
const blobsIn = (mask: Float32Array, width: number, height: number): readonly Blob[] => {
  const blobs: Blob[] = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start]) continue;
    mask[start] = 0;
    const found = [start];
    let [sumX, sumY, cut] = [0, 0, false];
    for (const at of found) {
      const [x, y] = [at % width, Math.floor(at / width)];
      sumX += x + 0.5;
      sumY += y + 0.5;
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        cut = true;
      }
      for (const [near, inside] of [
        [at - 1, x > 0],
        [at + 1, x < width - 1],
        [at - width, y > 0],
        [at + width, y < height - 1],
      ] as const) {
        if (!inside || !mask[near]) continue;
        mask[near] = 0;
        found.push(near);
      }
    }
    blobs.push({ area: found.length, x: sumX / found.length, y: sumY / found.length, cut });
  }
  return blobs;
};
