import { defineConfig } from '@playwright/test';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '../..');
const resultsJson = process.env.RESULTS_JSON
  ? path.resolve(process.cwd(), process.env.RESULTS_JSON)
  : path.join(repoRoot, 'test/e2e/results/results.json');

export default defineConfig({
  testDir: '.',
  globalSetup: './global-setup.ts',
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  outputDir: 'test-results',
  reporter: [
    ['list'],
    ['json', { outputFile: resultsJson }],
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3430',
    viewport: { width: 960, height: 540 },
    screenshot: 'on',
    video: { mode: 'on', size: { width: 960, height: 540 } },
    launchOptions: { chromiumSandbox: false },
  },
});
