import { defineConfig } from 'vite';

export default defineConfig({
  // Caminhos relativos: o mesmo build funciona em leeobarreiro.github.io/novo-portfolio/,
  // num domínio próprio ou servido localmente.
  base: './',
  server: { port: 5173, strictPort: true },
  build: {
    // O bundle é basicamente o Three.js (~670 kB, ~170 kB com gzip); o padrão de 500 kB só gera ruído.
    chunkSizeWarningLimit: 800,
  },
});
