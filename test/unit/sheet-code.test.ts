import { describe, expect, it } from 'vitest';
import { layoutSheet, MAX_ROWS } from '@/domain/layout';
import { mealRoute } from '@/domain/meal-route';
import { decodeMarker, encodeMarker, sheetIdFrom } from '@/domain/sheet-code';

describe('sheet codes', () => {
  it('survives the round trip', () => {
    const marker = { sheetId: sheetIdFrom(new Uint8Array(10).map((_, i) => i * 25)), corner: 'C' } as const;
    expect(decodeMarker(encodeMarker(marker))).toEqual(marker);
  });

  it.each(['https://example.com', 'IM1ABCDEFGHJKE', 'IM1ABCDEFGHJ!A', ''])(
    'ignores a foreign code: %s',
    (text) => {
      expect(decodeMarker(text)).toBeNull();
    },
  );

  it('refuses to make an id from too little randomness', () => {
    expect(() => sheetIdFrom(new Uint8Array(4))).toThrow(RangeError);
  });
});

describe('layoutSheet', () => {
  it('refuses a table that would run off the page', () => {
    const row = mealRoute.rows[0]!;
    expect(() =>
      layoutSheet({ ...mealRoute, rows: Array(MAX_ROWS + 1).fill(row) as (typeof row)[] }),
    ).toThrow();
    expect(() =>
      layoutSheet({ ...mealRoute, columns: [...mealRoute.columns, mealRoute.columns[0]!] }),
    ).toThrow();
  });
});
