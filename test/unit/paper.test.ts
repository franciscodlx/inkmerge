import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { GrayImage } from '@/domain/ink';
import { againstPaper } from '@/domain/paper';

const SIZE = 60;
const image = (at: (x: number, y: number) => number): GrayImage => ({
  width: SIZE,
  height: SIZE,
  pixels: Uint8ClampedArray.from({ length: SIZE * SIZE }, (_, i) => at(i % SIZE, Math.floor(i / SIZE))),
});

describe('comparing with the paper around', () => {
  it('sees no mark in a shadow, wherever its edge falls', async () => {
    await fc.assert(
      fc.property(fc.integer({ min: 14, max: 46 }), fc.integer({ min: 40, max: 220 }), (edge, dark) => {
        const tone = againstPaper(
          image((x) => (x < edge ? 230 : dark)),
          12,
        );
        // Smoothing softens the edge itself by one pixel.
        const wrong = [...tone].filter((value, i) => value < 0.74 && Math.abs((i % SIZE) - edge) > 1);
        expect(wrong).toEqual([]);
      }),
    );
  });

  it('sees a stroke equally well in the light and in the shadow', () => {
    for (const light of [1, 0.3]) {
      const tone = againstPaper(
        image((x) => (x >= 28 && x < 32 ? 80 : 230) * light),
        12,
      );
      expect(tone[30 * SIZE + 30]).toBeCloseTo(80 / 230, 1);
      expect(tone[30 * SIZE + 10]).toBeCloseTo(1, 1);
    }
  });
});
