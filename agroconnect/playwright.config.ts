import { defineConfig, devices } from '@playwright/test';

// Prérequis : `npm run db:start` puis `npm run build`. Les tests n'utilisent que la pile locale.
export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 3,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    trace: 'retain-on-failure',
    locale: 'fr-FR',
    ...devices['Pixel 7'],
    launchOptions: { args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] },
  },
  webServer: { command: 'npm start', url: 'http://127.0.0.1:3000/manifest.webmanifest', reuseExistingServer: true },
});
