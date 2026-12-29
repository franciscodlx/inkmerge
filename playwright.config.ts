import { defineConfig, devices } from '@playwright/test';
import { LOCAL_KEY, localEndpoint } from './test/backend/local-endpoint';

const PORT = 7319;
/** With the local backend running, the browser tests cover teams too. */
const endpoint = localEndpoint();

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: devices['Desktop Chrome'] },
    { name: 'phone', use: devices['Pixel 7'] },
  ],
  webServer: {
    command: `pnpm build && pnpm next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    env: endpoint ? { AMPLIFY_BACKEND_URL: endpoint, AMPLIFY_BACKEND_PUBLISHABLE_KEY: LOCAL_KEY } : {},
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
