import { readFile } from 'node:fs/promises';

const extension = JSON.parse(await readFile('package.json', 'utf8'));
export const engineName = '@longknot/modeler';
const dependency = extension.dependencies[engineName];
const match = /^file:(vendor\/longknot-modeler-(\d+\.\d+\.\d+)\.tgz)$/.exec(dependency);
if (!match) throw Error(`Expected a pinned vendor archive for ${engineName}`);
export const [, archivePath, engineVersion] = match;
export const engineId = `${engineName}@${engineVersion}`;
export function checkEngine(manifest) {
  if (manifest.name !== engineName || manifest.version !== engineVersion)
    throw Error(`Expected ${engineId}, got ${manifest.name}@${manifest.version}`);
}
