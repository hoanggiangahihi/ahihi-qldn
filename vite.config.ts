import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

const buildVersion = process.env.GITHUB_SHA?.slice(0, 8) || String(Date.now());
const builtAt = new Date().toISOString();

function writeVersionAndSwPlugin(): Plugin {
  return {
    name: 'ahihi-write-version-and-sw',
    apply: 'build',
    closeBundle() {
      const distDir = resolve(__dirname, 'dist');
      const versionPath = resolve(distDir, 'version.json');
      writeFileSync(
        versionPath,
        JSON.stringify({ version: buildVersion, builtAt }, null, 2),
        'utf-8'
      );

      const swPath = resolve(distDir, 'sw.js');
      if (existsSync(swPath)) {
        const swContent = readFileSync(swPath, 'utf-8');
        const nextSw = swContent.replace(/__AHIHI_CACHE_VERSION__/g, buildVersion);
        writeFileSync(swPath, nextSw, 'utf-8');
      }
    },
  };
}

export default defineConfig({
  base: './',
  define: {
    __APP_BUILD_VERSION__: JSON.stringify(buildVersion),
    __APP_BUILT_AT__: JSON.stringify(builtAt),
  },
  plugins: [react(), writeVersionAndSwPlugin()],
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
