import { defineConfig } from '@playwright/test';

// The app under test is wherever BASE_URL says. The suite stands up the mail
// catcher itself; the app must already be sending its mail there.
export default defineConfig({
  testDir: 'tests',
  fullyParallel: false,
  // One journey at a time: the app has one auction, and a journey that
  // closes its bidding closes it for every other.
  workers: 1,
  timeout: 60_000,
  // Long enough for a busy machine: a page that takes seconds is slow, not wrong.
  expect: { timeout: 20_000 },
  reporter: [['list']],
  use: {
    baseURL: process.env.BASE_URL ?? 'http://127.0.0.1:4100',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node mail.mjs',
      url: `http://127.0.0.1:${process.env.MAIL_HTTP_PORT ?? 2526}/mail`,
      reuseExistingServer: true,
    },
    {
      command: 'node square/replay.mjs',
      url: `http://127.0.0.1:${process.env.SQUARE_REPLAY_PORT ?? 2527}/calls`,
      reuseExistingServer: true,
    },
  ],
});
