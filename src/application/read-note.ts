/** What the server answers when somebody asks for a note to be read. */
export type NoteResult =
  { readonly status: 200; readonly note: string | null } | { readonly status: 400 | 401 | 413 | 429 | 503 };

export interface NoteRequest {
  readonly authorization: string | null;
  readonly png: Uint8Array;
}

export interface NoteDeps {
  /** Width and height, or null when the bytes are not a picture we accept. */
  readonly sizeOf: (png: Uint8Array) => { readonly width: number; readonly height: number } | null;
  readonly takeReading: (authorization: string) => Promise<'granted' | 'spent' | 'signed-out'>;
  readonly ask: (png: Uint8Array) => Promise<{ readonly note: string | null }>;
}

export const MAX_BYTES = 200_000;
/** The writing line of the widest column at 8 pixels per millimetre. A whole page does not fit. */
const MAX_WIDTH = 1600;
const MAX_HEIGHT = 200;

/** Cheap checks first, then the count, and the model last: nothing is billed before it is counted. */
export const readNote = async ({ authorization, png }: NoteRequest, deps: NoteDeps): Promise<NoteResult> => {
  if (!authorization?.startsWith('Bearer ')) return { status: 401 };
  if (png.length > MAX_BYTES) return { status: 413 };
  const size = deps.sizeOf(png);
  if (!size || size.width < 1 || size.height < 1) return { status: 400 };
  if (size.width > MAX_WIDTH || size.height > MAX_HEIGHT) return { status: 413 };
  try {
    const quota = await deps.takeReading(authorization);
    if (quota !== 'granted') return { status: quota === 'spent' ? 429 : 401 };
    return { status: 200, note: (await deps.ask(png)).note };
  } catch {
    return { status: 503 };
  }
};
