import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: process.env['CI'] ? 1 : 0,
  // CI: reporter `github` ghi test lỗi thành chú thích trên GitHub (xem được không cần tải log).
  reporter: process.env['CI'] ? [['github'], ['list']] : 'line',
});
