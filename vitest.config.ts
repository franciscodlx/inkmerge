import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const shared = {
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
};

export default defineConfig({
  test: {
    projects: [
      {
        ...shared,
        test: { name: 'unit', include: ['test/{unit,integration}/**/*.test.ts'], testTimeout: 20_000 },
      },
      // Needs the local backend: aws amplifygen3 local run
      {
        ...shared,
        test: {
          name: 'backend',
          include: ['test/backend/**/*.test.ts'],
          testTimeout: 20_000,
          hookTimeout: 60_000,
        },
      },
    ],
  },
});
