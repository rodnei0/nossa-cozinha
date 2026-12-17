import { defineConfig } from 'vite';

// Em desenvolvimento o Vite serve a tela e repassa /api e /auth ao servidor na porta 3001.
// Portas diferentes do Nossa Rotina (5173 e 3000) para os dois rodarem juntos.
export default defineConfig({
  server: {
    port: 5174,
    proxy: {
      '/api': { target: 'http://localhost:3001', changeOrigin: false },
      '/auth': { target: 'http://localhost:3001', changeOrigin: false },
    },
  },
  build: { target: 'es2022' },
});
