import type { Box, Homography, Point } from './geometry';
import { extract, type GrayImage } from './ink';
import { ROW_DOT, type RowDots } from './layout';

/** How far a dot may stray before the page counts as folded. Further out is the table's own frame. */
const SEARCH_MM = 4;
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
  const { width, height, pixels } = extract(photo, pageToPhoto, window);
  const paper = pixels.reduce((max, value) => Math.max(max, value), 0);
  let count = 0;
  let sumX = 0;
  let sumY = 0;
  pixels.forEach((value, i) => {
    if (value >= paper * BLACK_RATIO) return;
    count++;
    sumX += (i % width) + 0.5;
    sumY += Math.floor(i / width) + 0.5;
  });
  const mm = window.width / width;
  const area = count * mm ** 2;
  if (area < DOT_AREA_MM2 * 0.5 || area > DOT_AREA_MM2 * 1.6) return null;
  return { x: (sumX / count) * mm - SEARCH_MM, y: (sumY / count) * ((2 * SEARCH_MM) / height) - SEARCH_MM };
};
