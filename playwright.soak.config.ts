import { defineConfig } from '@playwright/test';

/** C17: soak rút gọn (NFR-CAP-001, NFR-PERF-004). Chạy riêng: `npm run soak` (khoảng 3–4 phút). */
export default defineConfig({
  testDir: 'tests/soak',
  timeout: 10 * 60_000,
  reporter: 'line',
});
