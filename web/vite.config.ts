import { defineConfig } from 'vite';

// Em desenvolvimento o Vite serve a tela e repassa /api ao Worker local (wrangler dev, porta 8787).
// Porta diferente do Nossa Rotina (5173) para os dois rodarem juntos.
// O service worker (src/sw.ts) sai no build como /sw.js, sem hash, para o navegador achar sempre no mesmo lugar.
export default defineConfig({
  server: {
    port: 5174,
    proxy: {
      '/api': { target: 'http://localhost:8787', changeOrigin: false },
    },
  },
  define: { __VERSAO__: JSON.stringify(Date.now().toString(36)) },
  build: {
    target: 'es2022',
    rollupOptions: {
      input: { index: 'index.html', sw: 'src/sw.ts' },
      output: { entryFileNames: (c) => (c.name === 'sw' ? 'sw.js' : 'assets/[name]-[hash].js') },
    },
  },
});
