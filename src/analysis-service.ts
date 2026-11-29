import { Worker } from 'node:worker_threads';
import type { Analysis } from './analysis.js';
import { MAX_SOURCE_BYTES } from './protocol.js';
const empty = (message: string): Analysis => ({
  issues: [{ code: 'VSC-E002', message, start: 0, end: 0 }],
  symbols: [],
  references: [],
  duration: 0,
});
export class AnalysisService {
  private jobs = new Map<string, { worker: Worker; finish: (value: Analysis | null) => void }>();
  constructor(
    private readonly workerPath: string,
    private readonly timeoutMs = 5000,
  ) {}
  run(key: string, source: string): Promise<Analysis | null> {
    this.cancel(key);
    if (source.length > MAX_SOURCE_BYTES || Buffer.byteLength(source, 'utf8') > MAX_SOURCE_BYTES)
      return Promise.resolve({
        issues: [{ code: 'VSC-E001', message: 'Source exceeds the 1MiB limit.', start: 0, end: 0 }],
        symbols: [],
        references: [],
        duration: 0,
      });
    return new Promise((resolve) => {
      const worker = new Worker(this.workerPath);
      let settled = false;
      const timer = setTimeout(
        () => finish(empty('Analysis exceeded the 5s limit. Simplify the document and retry.')),
        this.timeoutMs,
      );
      const finish = (value: Analysis | null) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        if (this.jobs.get(key)?.worker === worker) this.jobs.delete(key);
        void worker.terminate();
        resolve(value);
      };
      this.jobs.set(key, { worker, finish });
      worker.once('message', (value: Analysis) => finish(value));
      worker.once('error', (error) => finish(empty(error.message)));
      worker.once('exit', (code) => {
        if (!settled) finish(empty(`Analysis worker exited (${code}).`));
      });
      worker.postMessage(source);
    });
  }
  cancel(key: string) {
    this.jobs.get(key)?.finish(null);
  }
  dispose() {
    for (const job of [...this.jobs.values()]) job.finish(null);
  }
}
