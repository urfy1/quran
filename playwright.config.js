const { defineConfig } = require('@playwright/test');

const baseURL = process.env.PW_BASE_URL || 'http://127.0.0.1:4173';

module.exports = defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  use: {
    baseURL,
    headless: true,
  },
  webServer: {
    command: 'npx serve -s build -l 4173',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 30000,
  },
});