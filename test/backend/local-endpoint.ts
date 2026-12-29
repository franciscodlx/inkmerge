import { existsSync, readFileSync } from 'node:fs';

/** Every local stack accepts this key. It is not a secret and works nowhere else. */
export const LOCAL_KEY = 'hpk_v1.local';

/** Where `aws amplifygen3 local run` put the backend, or null when it never ran here. */
export const localEndpoint = (): string | null => {
  if (!existsSync('amplify.local.json')) return null;
  const { local } = JSON.parse(readFileSync('amplify.local.json', 'utf8')) as {
    local?: { endpoint?: string };
  };
  return local?.endpoint ?? null;
};
