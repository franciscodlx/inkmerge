import type { NextConfig } from 'next';

const dev = process.env.NODE_ENV === 'development';
/** Set by `aws amplifygen3 local run` and by every deployment. Without it, only the demo is offered. */
const backendUrl = process.env.AMPLIFY_BACKEND_URL;

/** Photos are read on the device. The only other origin a page may reach is the team's own backend. */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  `connect-src 'self'${backendUrl ? ` ${new URL(backendUrl).origin}` : ''}${dev ? ' ws:' : ''}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  poweredByHeader: false,
  // Public values: the publishable key only identifies the app, and row-level security guards the data.
  env: {
    AMPLIFY_BACKEND_URL: backendUrl,
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY,
    // Offer the button only where a model is connected.
    HANDWRITING: process.env.BEDROCK_MODEL_ID ? 'on' : 'off',
  },
  headers: () =>
    Promise.resolve([
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        ],
      },
    ]),
};

export default config;
