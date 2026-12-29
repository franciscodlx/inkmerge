import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { takeReading } from '@/infrastructure/reading-quota';
import type { Backend } from '@/infrastructure/backend';
import { LOCAL_KEY } from './local-endpoint';
import { cleanUp, requireEndpoint, setUsedToday, signedIn, usedToday, visitor } from './stack';

afterAll(cleanUp);

const bearer = async (client: Backend) =>
  `Bearer ${(await client.auth.getSession()).data.session!.access_token}`;
const take = (authorization: string) => takeReading(requireEndpoint(), LOCAL_KEY, authorization);

describe('the daily limit on readings', () => {
  let ana: string;
  let ben: string;
  let everybody: number;
  let client: Backend;

  beforeAll(async () => {
    everybody = usedToday();
    client = await signedIn('reader');
    [ana, ben] = await Promise.all([bearer(client), signedIn('reader').then(bearer)]);
  });

  // This run's readings come off the shared count, so runs do not add up.
  afterAll(() => setUsedToday(everybody));

  it('gives a person 40 readings, even when they ask for more at the same time', async () => {
    const answers = await Promise.all(Array.from({ length: 50 }, () => take(ana)));
    expect(answers.filter((answer) => answer === 'granted')).toHaveLength(40);
    expect(answers.filter((answer) => answer === 'spent')).toHaveLength(10);
    expect(await take(ben)).toBe('granted');
    expect(usedToday()).toBe(everybody + 41);
  });

  it('stops everybody at 300 a day', async () => {
    setUsedToday(299);
    expect(await take(ben)).toBe('granted');
    expect(await take(ben)).toBe('spent');
  });

  it('counts nothing for somebody who is not signed in', async () => {
    expect(await take('Bearer not-a-token')).toBe('signed-out');
    expect((await visitor().rpc('take_reading')).error?.code).toBe('42501');
  });

  it('keeps the counts out of reach', async () => {
    const { error } = await client.from('reading_counts' as 'teams').select('*');
    expect(error).not.toBeNull();
  });
});
