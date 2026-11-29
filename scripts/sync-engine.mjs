import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const engine = resolve(process.env.MODELER_ROOT ?? '../modeler-v2');
const manifest = JSON.parse(await readFile(resolve(engine, 'package.json'), 'utf8'));
if (manifest.name !== 'modeler-v2' || manifest.version !== '0.1.0')
  throw Error('Review and update the pinned dependency/version before syncing this engine.');
execFileSync('npm', ['run', 'check'], { cwd: engine, stdio: 'inherit' });
await mkdir('vendor', { recursive: true });
execFileSync('npm', ['pack', '--pack-destination', resolve('vendor')], {
  cwd: engine,
  stdio: 'inherit',
});
const bytes = await readFile('vendor/modeler-v2-0.1.0.tgz');
await writeFile(
  'vendor/ENGINE.md',
  `# Bundled engine\n\nmodeler-v2@0.1.0, explicitly refreshed from the approved local source build.\nSHA-256: ${createHash('sha256').update(bytes).digest('hex')}\n\nRun npm install after refreshing to update the lockfile integrity. Commit both\ntarball and lockfile. Runtime and VSIX builds do not use the source checkout.\n`,
);
console.log(
  'Engine snapshot refreshed. Run npm install, npm run check and integration tests before committing.',
);
