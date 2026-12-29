import { tidy } from './sheet';

/** A note is a few words on one line. Anything longer is the model talking, not the pen. */
const LONGEST_NOTE = 120;
export const UNREADABLE = 'UNREADABLE';

/** What a model answered, as a note somebody could have written, or null. */
export const noteFrom = (answer: string): string | null => {
  const text = tidy(answer.replace(/\p{Cc}/gu, ' ').replace(/^["“](.*)["”]$/u, '$1'));
  return !text || text.length > LONGEST_NOTE || text.toUpperCase().includes(UNREADABLE) ? null : text;
};
