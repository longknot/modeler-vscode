import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { unzipSync } from 'fflate';
const manifest = JSON.parse(await readFile('package.json', 'utf8'));
const archive = unzipSync(
  new Uint8Array(await readFile(`${manifest.name}-${manifest.version}.vsix`)),
);
const directory = await mkdtemp(join(tmpdir(), 'modeler-vscode-vsix-'));
try {
  for (const [name, bytes] of Object.entries(archive)) {
    if (!name.startsWith('extension/') || name.endsWith('/')) continue;
    if (name.includes('..') || name.includes('\\')) throw Error('Invalid package path');
    const file = join(directory, name);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, bytes);
  }
  process.env.MODELER_PACKAGED_EXTENSION = join(directory, 'extension');
  await import('./test-host.mjs');
  console.log(
    'PASS [VSC-R009] [VSC-R010] actual VS Code loaded isolated VSIX contents with no sibling sources/node_modules',
  );
} finally {
  await rm(directory, { recursive: true, force: true });
}
