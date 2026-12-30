import { describe, expect, it } from 'vitest';
import { en } from '@/ui/words/en';
import { es } from '@/ui/words/es';

/** Every sentence of a language, with the ones that take values already filled in. */
const sentences = (words: object, path = ''): [string, string][] =>
  Object.entries(words).flatMap(([key, value]: [string, unknown]): [string, string][] => {
    const at = `${path}/${key}`;
    if (typeof value === 'string') return [[at, value]];
    if (typeof value === 'function') return [[at, (value as (...args: number[]) => string)(2, 3, 4)]];
    return typeof value === 'object' && value ? sentences(value, at) : [];
  });

describe('the two languages', () => {
  const spanish = new Map(sentences(es));

  it('say everything, and nothing was left in English', () => {
    const untranslated = sentences(en).filter(
      ([at, sentence]) => !spanish.get(at) || (spanish.get(at) === sentence && sentence !== 'no'),
    );
    expect(untranslated).toEqual([]);
  });

  it('count one and many properly', () => {
    expect(en.review.merged(1, 0)).toBe('Merged. 1 change written to the records.');
    expect(es.review.merged(1, 0)).toBe('Listo. Se escribió 1 cambio en los registros.');
    expect(es.review.merged(3, 2)).toBe(
      'Listo. Se escribieron 3 cambios en los registros. Quedan 2 por revisar.',
    );
    expect(es.ownList.size(1, 2)).toBe('1 fila, 2 hojas.');
  });
});
