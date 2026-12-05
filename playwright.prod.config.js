import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e-prod',
  timeout: 60000,
  reporter: [['list']],
  use: { baseURL: 'https://buildora-smoky.vercel.app', launchOptions: { args: ['--enable-unsafe-swiftshader'] } },
  projects: [{ name: 'desktop', use: { ...devices['Desktop Chrome'] } }, { name: 'mobile', use: { ...devices['Pixel 7'] } }],
});
