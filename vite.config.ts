import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import type { Connect } from 'vite';

function createHanziDataMiddleware(): Connect.NextHandleFunction {
  return (req, res, next) => {
    if (!req.url) return next();
    const decoded = decodeURIComponent(req.url.replace(/^\//, '').split('?')[0]);
    if (!decoded.endsWith('.json')) return next();
    const filePath = path.resolve(
      process.cwd(),
      'node_modules/hanzi-writer-data',
      path.basename(decoded)
    );
    if (fs.existsSync(filePath)) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      fs.createReadStream(filePath).pipe(res);
      return;
    }
    next();
  };
}

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          pinyin: ['pinyin-pro'],
          hanzi: ['hanzi-writer'],
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'hanzi-writer-local-data',
      configureServer(server) {
        server.middlewares.use('/hanzi-data', createHanziDataMiddleware());
      },
      configurePreviewServer(server) {
        server.middlewares.use('/hanzi-data', createHanziDataMiddleware());
      },
      closeBundle() {
        // Pre-copy starter & built-in character stroke JSON files into dist/hanzi-data for offline static hosting
        try {
          const decksSource = fs.readFileSync(
            path.resolve(process.cwd(), 'src/data/decks.ts'),
            'utf8'
          );
          const chars = new Set<string>();
          for (const match of decksSource.matchAll(/char:\s*'([^']+)'/g)) {
            chars.add(match[1]);
          }
          for (const match of decksSource.matchAll(/^\s*([\u4e00-\u9fff]):\s*\{/gm)) {
            chars.add(match[1]);
          }
          const curriculumPath = path.resolve(
            process.cwd(),
            'src/data/elementaryCurriculum.json'
          );
          if (fs.existsSync(curriculumPath)) {
            const curriculum = JSON.parse(fs.readFileSync(curriculumPath, 'utf8')) as {
              semesters: Array<{ writeChars: string; readChars: string }>;
            };
            for (const sem of curriculum.semesters) {
              for (const ch of sem.writeChars) chars.add(ch);
              for (const ch of sem.readChars) chars.add(ch);
            }
          }
          const outDir = path.resolve(process.cwd(), 'dist/hanzi-data');
          fs.mkdirSync(outDir, { recursive: true });
          for (const ch of chars) {
            const srcFile = path.resolve(
              process.cwd(),
              'node_modules/hanzi-writer-data',
              `${ch}.json`
            );
            if (fs.existsSync(srcFile)) {
              fs.copyFileSync(srcFile, path.join(outDir, `${ch}.json`));
            }
          }
        } catch {
          // Non-fatal
        }
      },
    },
  ],
});
