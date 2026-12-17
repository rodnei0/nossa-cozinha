import { defineConfig } from 'vitest/config';

// Os testes sobem um D1 local (wrangler getPlatformProxy) por teste: um arquivo por vez.
export default defineConfig({
  test: {
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
