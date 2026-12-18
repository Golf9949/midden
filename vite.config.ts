import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2020', outDir: 'dist', assetsInlineLimit: 0,
    // the opening prototype ships beside the game at /proto/
    rollupOptions: { input: { main: 'index.html', proto: 'proto/index.html' } },
  },
  test: { include: ['tests/**/*.test.ts', 'src/**/*.test.ts'], testTimeout: 120000 },
} as never);
