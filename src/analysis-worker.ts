import { parentPort } from 'node:worker_threads';
import { analyze } from './analysis.js';
parentPort?.on('message', (source: unknown) => {
  try {
    if (typeof source !== 'string') throw Error('Expected source');
    parentPort?.postMessage(analyze(source));
  } catch (error) {
    parentPort?.postMessage({
      issues: [
        {
          code: 'VSC-E002',
          message: error instanceof Error ? error.message : 'Analysis failed',
          start: 0,
          end: 0,
        },
      ],
      symbols: [],
      references: [],
      duration: 0,
    });
  }
});
