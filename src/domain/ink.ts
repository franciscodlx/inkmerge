import { type Box, type Homography, inset, project } from './geometry';
import { againstPaper } from './paper';

export interface GrayImage {
  readonly width: number;
  readonly height: number;
  readonly pixels: Uint8ClampedArray;
}

export type InkVerdict = 'blank' | 'marked' | 'unsure';

export const PIXELS_PER_MM = 8;
/** Wider than a highlighter's stroke; anything wider is a shadow. */
export const WIDEST_MARK_MM = 4;
/** Stay clear of the printed frame: a slightly bent page moves it by up to about a millimetre. */
const FRAME_CLEARANCE_MM = 1.1;
/** A pixel is ink when it is this much darker than the paper around it, whatever the light. */
const INK_RATIO = 0.74;
/** Below: dust and noise. Above: nobody does this by accident. Between: ask a person. */
const BLANK_BELOW_MM2 = 0.35;
const MARKED_ABOVE_MM2 = 1.1;

/** Straightens one box of the page out of a photo taken at an angle. */
export const extract = (photo: GrayImage, pageToPhoto: Homography, box: Box): GrayImage => {
  const width = Math.max(1, Math.round(box.width * PIXELS_PER_MM));
  const height = Math.max(1, Math.round(box.height * PIXELS_PER_MM));
  const pixels = new Uint8ClampedArray(width * height);
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const point = project(pageToPhoto, {
        x: box.x + (column + 0.5) / PIXELS_PER_MM,
        y: box.y + (row + 0.5) / PIXELS_PER_MM,
      });
      pixels[row * width + column] = sample(photo, point.x, point.y);
    }
  }
  return { width, height, pixels };
};

/** Square millimetres of ink inside a box of the page. */
export const inkArea = (photo: GrayImage, pageToPhoto: Homography, box: Box): number => {
  const inner = inset(box, FRAME_CLEARANCE_MM);
  // Look a little further than the box, or a shadow that only clips its corner would pass for a mark.
  const patch = extract(photo, pageToPhoto, inset(inner, -WIDEST_MARK_MM));
  const tone = againstPaper(patch, WIDEST_MARK_MM * PIXELS_PER_MM);
  const edge = WIDEST_MARK_MM * PIXELS_PER_MM;
  let dark = 0;
  for (let y = edge; y < patch.height - edge; y++) {
    for (let x = edge; x < patch.width - edge; x++) {
      if ((tone[y * patch.width + x] ?? 1) < INK_RATIO) dark++;
    }
  }
  return dark / PIXELS_PER_MM ** 2;
};

export const judgeInk = (areaMm2: number): InkVerdict =>
  areaMm2 < BLANK_BELOW_MM2 ? 'blank' : areaMm2 > MARKED_ABOVE_MM2 ? 'marked' : 'unsure';

const sample = ({ width, height, pixels }: GrayImage, x: number, y: number): number => {
  const left = Math.min(Math.max(Math.floor(x - 0.5), 0), width - 2);
  const top = Math.min(Math.max(Math.floor(y - 0.5), 0), height - 2);
  const fx = Math.min(Math.max(x - 0.5 - left, 0), 1);
  const fy = Math.min(Math.max(y - 0.5 - top, 0), 1);
  const at = (column: number, row: number): number => pixels[row * width + column] ?? 255;
  return (
    (at(left, top) * (1 - fx) + at(left + 1, top) * fx) * (1 - fy) +
    (at(left, top + 1) * (1 - fx) + at(left + 1, top + 1) * fx) * fy
  );
};
