import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import * as esbuild from 'esbuild';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

const FAVICON_HREF =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Cdefs%3E%3ClinearGradient id='bg' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%23EF4444'/%3E%3Cstop offset='100%25' stop-color='%23EA580C'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='64' height='64' rx='16' fill='url(%23bg)'/%3E%3Cpath d='M19 52 C17 41 21 35 24 34 L40 34 C43 35 47 41 45 52 Z' fill='%23D97706' stroke='%2378350F' stroke-width='2.5'/%3E%3Cellipse cx='32' cy='34' rx='10' ry='3.5' fill='%23FBBF24' stroke='%2378350F' stroke-width='2'/%3E%3Crect x='24' y='23' width='16' height='11' rx='4' fill='%23FFFFFF' stroke='%23334155' stroke-width='2'/%3E%3Cpath d='M25 24 L39 24 L34 31 L30 31 Z' fill='%23DC2626'/%3E%3Ccircle cx='32' cy='16' r='8.5' fill='%23FED7AA' stroke='%237C2D12' stroke-width='2'/%3E%3Cpath d='M23.5 15 A8.5 8.5 0 0 1 40.5 15 Z' fill='%231E293B'/%3E%3Ccircle cx='29.2' cy='16.5' r='1.3' fill='%230F172A'/%3E%3Ccircle cx='34.8' cy='16.5' r='1.3' fill='%230F172A'/%3E%3C/svg%3E";

function dualFileAndServerPlugin(): Plugin {
  return {
    name: 'dual-file-and-server',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        if (ctx.server) {
          return html
            .replace(/<script[^>]*type="importmap"[^>]*>[\s\S]*?<\/script>\s*/g, '')
            .replace(
              /<script[^>]*id="app-entry"[^>]*>[\s\S]*?<\/script>/g,
              '<script type="module" src="/src/main.tsx"></script>'
            );
        }
        return html;
      },
    },
    async closeBundle() {
      const distDir = path.resolve(ROOT_DIR, 'dist');
      if (!fs.existsSync(distDir)) return;

      const distHtml = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
    <title>Nhảy Bao Bố — Đường Đua Gọi Tên Học Sinh</title>
    <link rel="icon" type="image/svg+xml" href="${FAVICON_HREF}" />
    <link rel="stylesheet" href="./standalone.css" />
  </head>
  <body class="bg-slate-50 text-slate-900 antialiased selection:bg-red-100 selection:text-red-900">
    <div id="root"></div>
    <script src="./standalone.js"></script>
  </body>
</html>
`;
      fs.writeFileSync(path.join(distDir, 'index.html'), distHtml, 'utf-8');

      // 1. Build 100% self-contained single-file HTML for 1-file USB/Zalo offline sharing
      const cssPath = path.join(distDir, 'standalone.css');
      const jsPath = path.join(distDir, 'standalone.js');
      if (fs.existsSync(cssPath) && fs.existsSync(jsPath)) {
        const cssContent = fs.readFileSync(cssPath, 'utf-8');
        const jsContent = fs.readFileSync(jsPath, 'utf-8').replace(/<\/script>/gi, '<\\/script>');
        const singleFileHtml = `<!doctype html>
<html lang="vi">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0" />
    <title>Nhảy Bao Bố — Đường Đua Gọi Tên Học Sinh (Bản Offline Độc Lập)</title>
    <link rel="icon" type="image/svg+xml" href="${FAVICON_HREF}" />
    <style>${cssContent}</style>
  </head>
  <body class="bg-slate-50 text-slate-900 antialiased selection:bg-red-100 selection:text-red-900">
    <div id="root"></div>
    <script>${jsContent}</script>
  </body>
</html>
`;
        fs.writeFileSync(
          path.join(ROOT_DIR, 'DuongDuaGoiTen_Offline.html'),
          singleFileHtml,
          'utf-8'
        );

        // 2. Build lightweight web/ bundle for GitHub Pages + PWA offline caching
        const webDir = path.resolve(ROOT_DIR, 'web');
        fs.rmSync(webDir, { recursive: true, force: true });
        fs.mkdirSync(webDir, { recursive: true });
        const webCss = cssContent.replace(/@font-face\{[^}]*\}/g, '');
        fs.writeFileSync(path.join(webDir, 'web.css'), webCss, 'utf-8');

        await esbuild.build({
          entryPoints: {
            app: path.resolve(ROOT_DIR, 'src/main.tsx'),
            engine: path.resolve(ROOT_DIR, 'src/engine/sackRaceEngine.ts'),
            excel: path.resolve(ROOT_DIR, 'src/utils/excelParser.ts'),
            roster: path.resolve(ROOT_DIR, 'src/components/StudentRosterPanel.tsx'),
            racescreen: path.resolve(ROOT_DIR, 'src/components/RaceScreen.tsx'),
            controls: path.resolve(ROOT_DIR, 'src/components/RaceControlPanel.tsx'),
            sidebar: path.resolve(ROOT_DIR, 'src/components/ClassSidebar.tsx'),
          },
          outdir: webDir,
          bundle: true,
          splitting: true,
          format: 'esm',
          target: 'es2020',
          minify: true,
          chunkNames: 'chunk-[hash]',
          external: [
            'react',
            'react-dom',
            'react-dom/client',
            'react/jsx-runtime',
            'lucide-react',
            'xlsx',
          ],
          loader: { '.css': 'empty', '.woff2': 'empty' },
        });
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [dualFileAndServerPlugin(), react()],
  cacheDir: path.resolve(ROOT_DIR, 'node_modules/.vite'),
  resolve: {
    alias: {
      xlsx: path.resolve(ROOT_DIR, 'node_modules/xlsx/dist/xlsx.mini.min.js'),
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: false,
  },
  build: {
    assetsInlineLimit: 100000,
    cssCodeSplit: false,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      input: path.resolve(ROOT_DIR, 'src/main.tsx'),
      output: {
        format: 'iife',
        name: 'StudentRaceAppBundle',
        entryFileNames: 'standalone.js',
        assetFileNames: (assetInfo) => {
          if (assetInfo.name && assetInfo.name.endsWith('.css')) {
            return 'standalone.css';
          }
          return 'assets/[name][extname]';
        },
      },
    },
  },
});
