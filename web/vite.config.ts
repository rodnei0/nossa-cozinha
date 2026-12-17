import { defineConfig } from 'vite';

// Em desenvolvimento o Vite serve a tela e repassa /api ao Worker local (wrangler dev, porta 8787).
// Porta diferente do Nossa Rotina (5173) para os dois rodarem juntos.
export default defineConfig({
  server: {
    port: 5174,
    proxy: {
      '/api': { target: 'http://localhost:8787', changeOrigin: false },
    },
  },
  build: { target: 'es2022' },
});
