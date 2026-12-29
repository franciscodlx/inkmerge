import { createClient } from '@aws-amplifygen3/backend-client-js';
import type { Database } from './database.types';

export type Backend = ReturnType<typeof createClient<Database>>;

/** Both values are public by design; row-level security decides what a caller sees. See next.config.ts. */
const url = process.env.AMPLIFY_BACKEND_URL;
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;

let client: Backend | undefined;

/** Null when the app runs without a backend: the demo needs none. Call it from browser code only. */
export const backend = (): Backend | null => {
  if (!url || !key) return null;
  client ??= createClient<Database>(url, key);
  return client;
};
