import { defineConfig } from 'vite';

// Drop-in script for any web app: dist/cnation-3d.js (exposes window.Cnation3D).
export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: 'src/widget.js',
      name: 'Cnation3D',
      formats: ['iife'],
      fileName: () => 'cnation-3d.js',
    },
  },
});
