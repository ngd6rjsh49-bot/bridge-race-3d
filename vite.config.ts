import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // Ensures assets load correctly on GitHub Pages and subpaths
  server: {
    host: '0.0.0.0',
    port: 5173
  }
});
