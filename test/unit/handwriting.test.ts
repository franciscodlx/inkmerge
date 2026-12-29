import { describe, expect, it, vi } from 'vitest';
import { MAX_BYTES, type NoteDeps, readNote } from '@/application/read-note';
import { noteFrom } from '@/domain/handwriting';
import { costPerThousand, judge } from '../../evals/handwriting/score';
import { pngSize } from '@/infrastructure/png';

describe('what a model answers', () => {
  it.each([
    ['  Knock on\n the window ', 'Knock on the window'],
    ['"Ring twice"', 'Ring twice'],
    ['Llamar al 3.º piso', 'Llamar al 3.º piso'],
  ])('keeps a note: %j', (answer, note) => expect(noteFrom(answer)).toBe(note));

  it.each([['UNREADABLE'], ['Unreadable.'], [''], ['   '], ['word '.repeat(40)]])(
    'does not take %j for a note',
    (answer) => expect(noteFrom(answer)).toBeNull(),
  );
});

describe('reading a note on the server', () => {
  const setUp = (over: Partial<NoteDeps> = {}) => {
    const deps = {
      sizeOf: vi.fn(() => ({ width: 496, height: 112 })),
      takeReading: vi.fn(() => Promise.resolve('granted' as const)),
      ask: vi.fn(() => Promise.resolve({ note: 'Ring twice' })),
      ...over,
    };
    return {
      deps,
      read: (png = new Uint8Array(100), authorization: string | null = 'Bearer a.b.c') =>
        readNote({ png, authorization }, deps),
    };
  };

  it('counts the reading before asking the model', async () => {
    const order: string[] = [];
    const { read } = setUp({
      takeReading: () => {
        order.push('count');
        return Promise.resolve('granted');
      },
      ask: () => {
        order.push('ask');
        return Promise.resolve({ note: 'Ring twice' });
      },
    });
    expect(await read()).toEqual({ status: 200, note: 'Ring twice' });
    expect(order).toEqual(['count', 'ask']);
  });

  it.each([
    ['nobody is signed in', {}, new Uint8Array(1), null, 401],
    [
      'the token is refused',
      { takeReading: () => Promise.resolve('signed-out' as const) },
      undefined,
      undefined,
      401,
    ],
    ['the day is spent', { takeReading: () => Promise.resolve('spent' as const) }, undefined, undefined, 429],
    ['the count fails', { takeReading: () => Promise.reject(new Error('down')) }, undefined, undefined, 503],
    ['it is not a picture', { sizeOf: () => null }, undefined, undefined, 400],
    ['it is a whole page', { sizeOf: () => ({ width: 1700, height: 2200 }) }, undefined, undefined, 413],
    ['it is too heavy', {}, new Uint8Array(MAX_BYTES + 1), undefined, 413],
  ])('never reaches the model when %s', async (_why, over, png, authorization, status) => {
    const { deps, read } = setUp(over);
    expect(await read(png, authorization)).toEqual({ status });
    expect(deps.ask).not.toHaveBeenCalled();
  });

  it('answers calmly when the model fails', async () => {
    const { read } = setUp({
      ask: () => Promise.reject(new Error('Access to Bedrock models is not allowed')),
    });
    expect(await read()).toEqual({ status: 503 });
  });
});

describe('scoring the evaluation', () => {
  it.each([
    ['Ring twice.', 'ring twice', 'right'],
    ['New phone 555-0142', 'New phone 555-0147', 'wrong'],
    ['La llave está con la vecina', 'La llave esta con la vecina', 'wrong'],
    ['Ring twice', null, 'declined'],
  ] as const)('%s / %s is %s', (expected, answer, outcome) => expect(judge(expected, answer)).toBe(outcome));

  it('turns tokens into dollars', () => {
    expect(costPerThousand({ input: 10_000, output: 500 }, { input: 0.1, output: 0.5 }, 10)).toBeCloseTo(
      0.125,
    );
  });
});

describe('the size of a PNG', () => {
  it('reads the header, and refuses anything else', () => {
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452000001f0000000700800000000', 'hex');
    expect(pngSize(new Uint8Array([...png, 0, 0, 0, 0]))).toEqual({ width: 496, height: 112 });
    expect(pngSize(new Uint8Array(64))).toBeNull();
    expect(pngSize(png.subarray(0, 12))).toBeNull();
  });
});
