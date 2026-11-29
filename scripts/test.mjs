import { readdir } from 'node:fs/promises';
for (const file of (await readdir(new URL('../test/', import.meta.url)))
  .filter((file) => file.endsWith('.test.ts'))
  .sort())
  await import(new URL(`../test/${file}`, import.meta.url));
