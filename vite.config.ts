import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

function collectDistFiles(dir: string, root: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    const stats = statSync(fullPath);
    if (stats.isDirectory()) {
      results.push(...collectDistFiles(fullPath, root));
    } else {
      const rel = relative(root, fullPath).split(sep).join('/');
      if (rel !== 'sw.js') {
        results.push(`./${rel}`);
      }
    }
  }
  return results.sort();
}

function precacheSwPlugin(): Plugin {
  return {
    name: 'factor-blaster-precache-sw',
    apply: 'build',
    closeBundle() {
      const distDir = join(process.cwd(), 'dist');
      const swPath = join(distDir, 'sw.js');
      if (!existsSync(swPath)) {
        return;
      }

      const assets = ['./', ...collectDistFiles(distDir, distDir)];
      const hash = createHash('sha256')
        .update(
          assets
            .filter((p) => p !== './')
            .map((p) => {
              const filePath = join(distDir, p.slice(2));
              return `${p}:${readFileSync(filePath).toString('base64')}`;
            })
            .join('\n'),
        )
        .digest('hex')
        .slice(0, 12);

      const cacheName = `factor-blaster-${hash}`;
      const swSource = readFileSync(swPath, 'utf8')
        .replaceAll('__CACHE_NAME__', cacheName)
        .replaceAll('__PRECACHE_ASSETS__', JSON.stringify(assets));

      writeFileSync(swPath, swSource, 'utf8');
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [precacheSwPlugin()],
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
  },
});
