export type Quota = 'granted' | 'spent' | 'signed-out';

/**
 * Counts one reading as the person who asks. The backend checks their token, so nobody can spend
 * somebody else's readings, and the server holds no privileged key.
 */
export const takeReading = async (url: string, key: string, authorization: string): Promise<Quota> => {
  const response = await fetch(`${url}/rest/rpc/take_reading`, {
    method: 'POST',
    headers: { apikey: key, authorization, 'content-type': 'application/json' },
    body: '{}',
    cache: 'no-store',
    signal: AbortSignal.timeout(8_000),
  });
  if (response.status === 401 || response.status === 403) return 'signed-out';
  if (!response.ok) throw new Error(`The reading was not counted: ${response.status}`);
  return (await response.json()) === true ? 'granted' : 'spent';
};
