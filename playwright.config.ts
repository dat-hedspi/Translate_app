import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: process.env['CI'] ? 1 : 0,
  // Máy CI ít nhân: chạy từng test một để Electron không khởi động chồng nhau (ETXTBSY, file đang bị dùng)
  // và kịch bản âm thanh thời gian thực không bị trễ.
  ...(process.env['CI'] ? { workers: 1 } : {}),
  // CI: reporter `github` ghi test lỗi thành chú thích trên GitHub (xem được không cần tải log).
  reporter: process.env['CI'] ? [['github'], ['list']] : 'line',
});
