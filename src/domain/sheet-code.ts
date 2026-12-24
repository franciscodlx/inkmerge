/** Letters and digits that survive a phone call: no I, L, O or U. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const ID_LENGTH = 10;
const PREFIX = 'IM1';

export const CORNERS = ['A', 'B', 'C', 'D'] as const;
/** A is top left, then clockwise: B top right, C bottom right, D bottom left. */
export type Corner = (typeof CORNERS)[number];

export interface Marker {
  readonly sheetId: string;
  readonly corner: Corner;
}

const PATTERN = new RegExp(`^${PREFIX}([${ALPHABET}]{${ID_LENGTH}})([ABCD])$`, 'u');

export const sheetIdFrom = (random: Uint8Array): string => {
  if (random.length < ID_LENGTH) throw new RangeError(`A sheet id needs ${ID_LENGTH} random bytes`);
  return Array.from(random.subarray(0, ID_LENGTH), (byte) => ALPHABET.charAt(byte % 32)).join('');
};

export const encodeMarker = ({ sheetId, corner }: Marker): string => `${PREFIX}${sheetId}${corner}`;

export const decodeMarker = (text: string): Marker | null => {
  const match = PATTERN.exec(text);
  const sheetId = match?.[1];
  const corner = CORNERS.find((candidate) => candidate === match?.[2]);
  return sheetId !== undefined && corner !== undefined ? { sheetId, corner } : null;
};
