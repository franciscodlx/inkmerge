/** Case and punctuation do not change what a volunteer meant; digits and accents do. */
const plain = (text: string): string =>
  text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export type Outcome = 'right' | 'wrong' | 'declined';

/** "Declined" costs the person some typing. "Wrong" can slip past them, so it is counted apart. */
export const judge = (expected: string, answer: string | null): Outcome =>
  answer === null ? 'declined' : plain(expected) === plain(answer) ? 'right' : 'wrong';

export const costPerThousand = (
  tokens: { readonly input: number; readonly output: number },
  price: { readonly input: number; readonly output: number },
  notes: number,
): number => ((tokens.input * price.input + tokens.output * price.output) / 1e6 / notes) * 1000;
