import { type GrayImage, PIXELS_PER_MM, WIDEST_MARK_MM } from '@/domain/ink';
import { againstPaper } from '@/domain/paper';
import { canvasFrom } from './browser-photo';

/**
 * The ink of one cell as a small PNG: half size, four greys, and the paper made plain white. About 2 KB
 * instead of 70, and it carries nothing of the table under the page.
 */
export const inkPicture = (ink: GrayImage): string | null => {
  try {
    return canvasFrom(simplified(ink)).toDataURL('image/png');
  } catch {
    return null;
  }
};

const LEVELS = 3;

export const simplified = (ink: GrayImage): GrayImage => {
  const tone = againstPaper(ink, WIDEST_MARK_MM * PIXELS_PER_MM);
  const width = Math.max(1, Math.floor(ink.width / 2));
  const height = Math.max(1, Math.floor(ink.height / 2));
  const pixels = new Uint8ClampedArray(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = 2 * y * ink.width + 2 * x;
      const mean =
        ((tone[at] ?? 1) +
          (tone[at + 1] ?? 1) +
          (tone[at + ink.width] ?? 1) +
          (tone[at + ink.width + 1] ?? 1)) /
        4;
      // Stretch from faint pencil to paper, then round.
      pixels[y * width + x] =
        (Math.round(Math.min(1, Math.max(0, (mean - 0.3) / 0.6)) * LEVELS) / LEVELS) * 255;
    }
  }
  return { width, height, pixels };
};
