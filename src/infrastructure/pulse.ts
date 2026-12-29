/** True when a query travels through the Data API and Postgres answers it. */
export const databaseAnswers = async (url: string, key: string): Promise<boolean> => {
  try {
    const response = await fetch(`${url}/rest/rpc/pulse`, {
      method: 'POST',
      headers: { apikey: key, 'content-type': 'application/json' },
      body: '{}',
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    return response.ok && !Number.isNaN(Date.parse((await response.json()) as string));
  } catch {
    return false;
  }
};
