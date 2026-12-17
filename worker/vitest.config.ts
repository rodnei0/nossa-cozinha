import { defineConfig } from 'vitest/config';

// Os testes sobem um D1 local (wrangler getPlatformProxy) por arquivo e o zeram a cada teste: um arquivo por vez.
export default defineConfig({
  test: {
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
