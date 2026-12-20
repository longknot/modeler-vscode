import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { archivePath, checkEngine, engineId } from './engine-pin.mjs';
const engine = resolve(process.env.MODELER_ROOT ?? '../modeler-v2');
const manifest = JSON.parse(await readFile(resolve(engine, 'package.json'), 'utf8'));
checkEngine(manifest);
execFileSync('npm', ['run', 'check'], { cwd: engine, stdio: 'inherit' });
await mkdir('vendor', { recursive: true });
execFileSync('npm', ['pack', '--pack-destination', resolve('vendor')], {
  cwd: engine,
  stdio: 'inherit',
});
const bytes = await readFile(archivePath);
await writeFile(
  'vendor/ENGINE.md',
  `# Bundled engine\n\n${engineId}, explicitly refreshed from the approved local source build.\nSHA-256: ${createHash('sha256').update(bytes).digest('hex')}\n\nRun npm install after refreshing to update the lockfile integrity. Commit both\ntarball and lockfile. Runtime and VSIX builds do not use the source checkout.\n`,
);
console.log(
  'Engine snapshot refreshed. Run npm install, npm run check and integration tests before committing.',
);
