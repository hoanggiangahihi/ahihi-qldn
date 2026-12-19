import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    target: ['es2020', 'safari15'],
    outDir: 'dist',
    sourcemap: false,
  },
  resolve: {
    alias: {
      // Dùng bản browser bundle của exceljs để tránh lỗi Node polyfill trên Vite & Safari 15
      exceljs: 'exceljs/dist/exceljs.min.js',
    },
  },
});
