import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mealRoute } from '@/domain/meal-route';
import { browserSpace } from '@/infrastructure/browser-space';
import { spaceContract } from '../contract/record-book';

const stored = new Map<string, string>();
beforeEach(() => {
  stored.clear();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
    removeItem: (key: string) => stored.delete(key),
  });
});

describe('the demo in one browser', () => {
  spaceContract(() => Promise.resolve(browserSpace));

  it('falls back to the example when what is stored cannot be read', async () => {
    stored.set('inkmerge.records', '{"title":');
    stored.set('inkmerge.sheets', '[{"id":7}]');
    expect(await browserSpace.records.load()).toEqual(mealRoute);
    expect(await browserSpace.sheets.find('0000000000')).toBeNull();
  });
});
