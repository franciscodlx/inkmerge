import { defineConfig, devices } from '@playwright/test';
import { LOCAL_KEY, localEndpoint } from './test/backend/local-endpoint';

const PORT = 7319;
const MODEL_PORT = 7318;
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
  webServer: [
    {
      command: `node e2e/fake-bedrock.mjs ${MODEL_PORT}`,
      // It speaks HTTP/2 only, as Bedrock does, so wait for the port and not for a page.
      port: MODEL_PORT,
      reuseExistingServer: !process.env.CI,
    },
    {
      command: `pnpm build && pnpm next start -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      env: endpoint
        ? {
            AMPLIFY_BACKEND_URL: endpoint,
            AMPLIFY_BACKEND_PUBLISHABLE_KEY: LOCAL_KEY,
            // The real client talks to a stand-in: no account, no cost, the same answers every time.
            BEDROCK_REGION: 'us-east-1',
            BEDROCK_MODEL_ID: 'amazon.nova-lite-v1:0',
            AWS_ENDPOINT_URL_BEDROCK_RUNTIME: `http://localhost:${MODEL_PORT}`,
            AWS_ACCESS_KEY_ID: 'stand-in',
            AWS_SECRET_ACCESS_KEY: 'stand-in',
            AWS_SESSION_TOKEN: '',
            AWS_PROFILE: '',
          }
        : {},
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
