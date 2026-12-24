import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cornersOf, fitHomography, project } from '@/domain/geometry';

const jitter = fc.double({ min: -60, max: 60, noNaN: true });

describe('fitHomography', () => {
  it('recovers any reasonable camera angle to a hundredth of a pixel', async () => {
    await fc.assert(
      fc.property(fc.array(jitter, { minLength: 8, maxLength: 8 }), (moves) => {
        const from = cornersOf({ x: 0, y: 0, width: 216, height: 279 });
        const to = cornersOf({ x: 100, y: 100, width: 1200, height: 1500 }).map(({ x, y }, i) => ({
          x: x + moves[2 * i]!,
          y: y + moves[2 * i + 1]!,
        }));
        const h = fitHomography(from.map((point, i) => ({ from: point, to: to[i]! })))!;
        from.forEach((point, i) => {
          const landed = project(h, point);
          expect(Math.hypot(landed.x - to[i]!.x, landed.y - to[i]!.y)).toBeLessThan(0.01);
        });
      }),
    );
  });

  it('gives up on points that do not span a plane', () => {
    const line = [0, 1, 2, 3].map((n) => ({ from: { x: n, y: n }, to: { x: n, y: n } }));
    expect(fitHomography(line)).toBeNull();
    expect(fitHomography(line.slice(0, 3))).toBeNull();
  });
});
