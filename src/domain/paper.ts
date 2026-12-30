import type { GrayImage } from './ink';

/**
 * How bright each pixel is compared with the bare paper around it: 1 is paper, near 0 is black.
 *
 * The paper is what is left after filling in everything narrower than `widestMarkPx` (a morphological closing).
 * Pen strokes are filled in and vanish; the edge of a shadow is wider than that, so it stays and cancels out.
 */
export const againstPaper = (image: GrayImage, widestMarkPx: number): Float32Array => {
  const { width, height } = image;
  const reach = Math.ceil(widestMarkPx / 2);
  const smooth = blurred(image);
  const highest = slide(slide(smooth, width, height, reach, Math.max), width, height, reach, Math.max, true);
  const paper = slide(slide(highest, width, height, reach, Math.min), width, height, reach, Math.min, true);
  return smooth.map((value, i) => value / Math.max(paper[i] ?? 1, 1));
};

/** Averages each pixel with its neighbours, so that sensor noise does not pass for paper or for ink. */
const blurred = ({ width, height, pixels }: GrayImage): Float32Array => {
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let row = Math.max(0, y - 1); row <= Math.min(height - 1, y + 1); row++) {
        for (let column = Math.max(0, x - 1); column <= Math.min(width - 1, x + 1); column++) {
          sum += pixels[row * width + column] ?? 0;
          count++;
        }
      }
      out[y * width + x] = sum / count;
    }
  }
  return out;
};

/**
 * The highest (or lowest) value within `reach` of each pixel, along rows or columns. Van Herk's method: running
 * values from both ends of each block, so the cost does not grow with the reach. Old phones notice.
 */
const slide = (
  values: Float32Array,
  width: number,
  height: number,
  reach: number,
  pick: (a: number, b: number) => number,
  down = false,
): Float32Array => {
  const [lines, length] = down ? [width, height] : [height, width];
  const at = (line: number, i: number): number => (down ? i * width + line : line * width + i);
  const span = 2 * reach + 1;
  const padded = length + 2 * reach;
  const fromLeft = new Float32Array(padded);
  const fromRight = new Float32Array(padded);
  const out = new Float32Array(values.length);
  for (let line = 0; line < lines; line++) {
    const value = (i: number): number => values[at(line, Math.min(length - 1, Math.max(0, i - reach)))] ?? 0;
    for (let i = 0; i < padded; i++) {
      fromLeft[i] = i % span === 0 ? value(i) : pick(fromLeft[i - 1] ?? 0, value(i));
    }
    for (let i = padded - 1; i >= 0; i--) {
      const last = i === padded - 1 || i % span === span - 1;
      fromRight[i] = last ? value(i) : pick(fromRight[i + 1] ?? 0, value(i));
    }
    for (let i = 0; i < length; i++) {
      out[at(line, i)] = pick(fromRight[i] ?? 0, fromLeft[i + 2 * reach] ?? 0);
    }
  }
  return out;
};
