import { readFileSync } from 'node:fs';

const { name, version } = JSON.parse(readFileSync('package.json', 'utf8'));
const { GITHUB_EVENT_NAME: event, GITHUB_REF: ref } = process.env;
console.log(`vsix=${name}-${version}.vsix`);

if (event === 'push' && ref?.startsWith('refs/tags/v')) {
  const tag = `v${version}`;
  if (ref !== `refs/tags/${tag}`) {
    throw Error(`Expected release tag ${tag} for ${name}, received ${ref}`);
  }
  console.log(`tag=${tag}`);
}
