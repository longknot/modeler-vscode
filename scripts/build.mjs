import { createHash } from 'node:crypto';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { build, context } from 'esbuild';
import { archivePath, checkEngine, engineId, engineName } from './engine-pin.mjs';
checkEngine(JSON.parse(await readFile(`node_modules/${engineName}/package.json`, 'utf8')));
await mkdir('dist', { recursive: true });
await mkdir('media', { recursive: true });
await Promise.all(
  [
    ['dist/codicon.css', 'codicon.css'],
    ['dist/codicon.ttf', 'codicon.ttf'],
    ['LICENSE', 'codicons-LICENSE.txt'],
    ['LICENSE-CODE', 'codicons-LICENSE-CODE.txt'],
  ].map(([source, destination]) =>
    copyFile(`node_modules/@vscode/codicons/${source}`, `media/${destination}`),
  ),
);
const common = {
  bundle: true,
  minify: !process.argv.includes('--watch'),
  sourcemap: false,
  logLevel: 'info',
  target: 'es2022',
};
const configs = [
  {
    ...common,
    entryPoints: ['src/extension.ts'],
    platform: 'node',
    format: 'cjs',
    outfile: 'dist/extension.cjs',
    external: ['vscode'],
  },
  {
    ...common,
    entryPoints: ['src/analysis-worker.ts'],
    platform: 'node',
    format: 'cjs',
    outfile: 'dist/analysis-worker.cjs',
  },
  {
    ...common,
    entryPoints: ['src/model-worker.ts'],
    platform: 'browser',
    format: 'iife',
    outfile: 'media/model-worker.js',
  },
  {
    ...common,
    entryPoints: ['src/preview.ts'],
    platform: 'browser',
    format: 'iife',
    outfile: 'media/preview.js',
  },
  {
    ...common,
    entryPoints: ['test/extension-host.ts'],
    platform: 'node',
    format: 'cjs',
    outfile: 'dist/test-host.cjs',
    external: ['vscode'],
  },
];
if (process.argv.includes('--watch')) {
  for (const config of configs) {
    const watcher = await context(config);
    await watcher.watch();
  }
} else {
  for (const config of configs) await build(config);
}
const bytes = await readFile(archivePath);
await writeFile(
  'dist/build-info.json',
  `${JSON.stringify({ engine: engineId, sha256: createHash('sha256').update(bytes).digest('hex') }, null, 2)}\n`,
);
