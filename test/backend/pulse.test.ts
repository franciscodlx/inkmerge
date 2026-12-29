import { expect, it } from 'vitest';
import { databaseAnswers } from '@/infrastructure/pulse';
import { LOCAL_KEY } from './local-endpoint';
import { requireEndpoint } from './stack';

it('tells a working database from one that does not answer', async () => {
  expect(await databaseAnswers(requireEndpoint(), LOCAL_KEY)).toBe(true);
  expect(await databaseAnswers(requireEndpoint(), 'not-a-key')).toBe(false);
  expect(await databaseAnswers('http://127.0.0.1:9', LOCAL_KEY)).toBe(false);
});
