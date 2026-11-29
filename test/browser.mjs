import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { launchTestBrowser, withCleanup } from './browser-session.mjs';
const built = await build({
  entryPoints: ['src/html.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  write: false,
});
const { previewHtml } = await import(
  `data:text/javascript;base64,${Buffer.from(built.outputFiles[0].text).toString('base64')}`
);
const js = await readFile('media/model-worker.js', 'utf8');
const hungFixture = `${js}\nconst actualHandler=self.onmessage;self.onmessage=e=>{if(e.data?.command?.source==='__test_unresponsive_worker__')while(true){};actualHandler(e);};`;
const faultBuild = await build({
  entryPoints: ['src/preview.ts'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  write: false,
  plugins: [
    {
      name: 'test-render-faults',
      setup(api) {
        api.onResolve({ filter: /^modeler-v2\/render$/ }, () => ({
          path: 'renderer',
          namespace: 'test-renderer',
        }));
        api.onLoad({ filter: /.*/, namespace: 'test-renderer' }, () => ({
          contents: `
 import * as actual from ${JSON.stringify(resolve('node_modules/modeler-v2/dist/render.js'))};
 export const createWebGPUBackend=actual.createWebGPUBackend;
 export function createWebGL2Backend(canvas){const backend=actual.createWebGL2Backend(canvas);return new Proxy(backend,{get(target,key){
  if(key==='upload')return buffers=>{if(window.__failRenderer)throw Error('Injected GPU upload failure');return target.upload(buffers);};
  if(key==='capturePixels')return async(w,h)=>{if(window.__holdCaptures)return new Promise(resolve=>{window.__captures.push({resolve,w,h,backend:target});});return target.capturePixels(w,h);};
  const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;
 }});}
 `,
          resolveDir: process.cwd(),
          loader: 'js',
        }));
      },
    },
  ],
});
const server = createServer(async (req, res) => {
  try {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/') {
      const host = `http://${req.headers.host}`;
      res.setHeader('Content-Type', 'text/html');
      res.end(
        previewHtml({
          script: `${host}/media/preview.js${req.url.includes('faults') ? '?faults=1' : ''}`,
          worker: `${host}/media/model-worker.js`,
          style: `${host}/media/preview.css`,
          cspSource: host,
          nonce: 'testnonce',
        }),
      );
      return;
    }
    if (!['/media/preview.js', '/media/model-worker.js', '/media/preview.css'].includes(path)) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader('Content-Type', path.endsWith('.css') ? 'text/css' : 'text/javascript');
    res.end(
      path.endsWith('model-worker.js')
        ? hungFixture
        : path.endsWith('preview.js') && req.url.includes('faults')
          ? faultBuild.outputFiles[0].text
          : await readFile(`.${path}`),
    );
  } catch (error) {
    res.writeHead(500);
    res.end(String(error));
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let session;
const source = 'startshape MAIN\nrule MAIN { R .9 G .7 B .2 BALL }';
await withCleanup(
  async () => {
    session = await launchTestBrowser();
    const context = await session.browser.newContext({ viewport: { width: 900, height: 1100 } });
    await session.prepareContext(context);
    const page = await context.newPage();
    const errors = [];
    let writes = 0;
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (r) => {
      if (r.method() !== 'GET') writes++;
    });
    await page.addInitScript(() => {
      window.__events = [];
      window.__revision = 0;
      window.__source = '';
      window.__captures = [];
      window.__holdCaptures = false;
      window.__failRenderer = false;
      window.__compile = () => {
        window.__revision++;
        window.postMessage(
          {
            type: 'source',
            revision: window.__revision,
            source: window.__source,
            name: 'test.mdg',
            timeoutMs: 1000,
            resolution: 128,
          },
          '*',
        );
      };
      window.acquireVsCodeApi = () => ({
        postMessage(message) {
          window.__events.push(message);
          if (message.type === 'params') {
            window.__revision++;
            window.postMessage(
              { type: 'params', revision: window.__revision, params: message.params },
              '*',
            );
          }
          if (message.type === 'request') {
            if (message.action === 'compile') window.__compile();
            else if (['png', 'stl', 'reset'].includes(message.action))
              window.postMessage(
                {
                  type: 'action',
                  revision: window.__revision,
                  action: message.action,
                  token: `${message.action}-${window.__revision}`,
                  resolution: 128,
                },
                '*',
              );
          }
        },
      });
    });
    await page.goto(`http://127.0.0.1:${server.address().port}/?faults=1`);
    await page.waitForFunction(() => window.__events.some((e) => e.type === 'ready'));
    const compile = async (text) => {
      await page.evaluate((value) => {
        window.__source = value;
        window.__compile();
      }, text);
      await page.waitForFunction(() =>
        window.__events.some(
          (e) => e.type === 'compiled' && e.ok && e.revision === window.__revision,
        ),
      );
    };
    await compile(source);
    await page.evaluate(() => {
      window.__failRenderer = true;
      window.__compile();
    });
    await page.waitForFunction(() =>
      window.__events.some(
        (e) => e.type === 'compiled' && !e.ok && e.revision === window.__revision,
      ),
    );
    assert.equal(await page.locator('#stl').isDisabled(), true);
    assert.ok((await page.locator('#errors').textContent()).includes('Injected GPU'));
    await page.evaluate(() => {
      window.__failRenderer = false;
    });
    await compile(source);
    const visible = await page
      .locator('#scene')
      .screenshot({ path: '/tmp/modeler-vscode-preview.png' });
    assert.ok(visible.length > 3000);
    for (const format of ['stl', 'png']) {
      await page.locator(`#${format}`).click();
      await page.waitForFunction(
        (format) =>
          window.__events.some(
            (e) =>
              e.type === 'exportData' && e.format === format && e.revision === window.__revision,
          ),
        format,
      );
      const data = await page.evaluate(
        (format) =>
          window.__events.findLast((e) => e.type === 'exportData' && e.format === format).data,
        format,
      );
      const bytes = Buffer.from(data, 'base64');
      if (format === 'stl') assert.equal(bytes.length, 84 + 50 * bytes.readUInt32LE(80));
      else {
        assert.equal(bytes.readUInt32BE(16), 128);
        assert.equal(bytes.readUInt32BE(20), 128);
        const colored = await page.evaluate(async (data) => {
          const b = await createImageBitmap(
            new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]),
          );
          const c = new OffscreenCanvas(b.width, b.height);
          const ctx = c.getContext('2d');
          ctx.drawImage(b, 0, 0);
          const p = ctx.getImageData(0, 0, b.width, b.height).data;
          let count = 0;
          for (let i = 0; i < p.length; i += 4) if (p[i] + p[i + 1] + p[i + 2] > 30) count++;
          return count;
        }, data);
        assert.ok(colored > 100);
        await writeFile('/tmp/modeler-vscode-scene.png', bytes);
      }
    }
    await page.evaluate(() => {
      window.__source = 'rule BROKEN {';
      window.__compile();
    });
    await page.waitForFunction(() =>
      window.__events.some(
        (e) => e.type === 'compiled' && !e.ok && e.revision === window.__revision,
      ),
    );
    assert.equal(await page.locator('#stl').isDisabled(), true);
    await compile(
      'param float radius = 1 [.1, 2]\nduration 2\nstartshape MAIN\nrule MAIN { R 1 BALL { s $radius } }',
    );
    await page.locator('summary').click();
    await page.locator('input[aria-label="radius"]').fill('1.5');
    await page.locator('input[aria-label="radius"]').press('Tab');
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    await page.locator('#time').fill('1');
    await page.locator('#time').dispatchEvent('input');
    await page.waitForFunction(() =>
      document.querySelector('#clock').textContent.startsWith('1.00'),
    );
    await page.locator('#play').click();
    await page.waitForTimeout(80);
    await page.locator('#play').click();
    const font = await readFile('test/fixtures/profile.otf');
    await page.evaluate(
      (data) =>
        window.postMessage(
          {
            type: 'font',
            revision: ++window.__revision,
            source: window.__source,
            data,
            name: 'profile.otf',
          },
          '*',
        ),
      font.toString('base64'),
    );
    await page.waitForFunction(() =>
      document.querySelector('#font-status').textContent.includes('bound'),
    );
    await compile(
      'startshape MAIN\nrule MAIN { R .2 G 1 B .3 MOVETO { x -.4 y -.5 z -.3 } LINETO(P) { z .6 } }\nrule P { GLYPHS("local-font","B") CAP }',
    );
    await page.locator('#scene').screenshot({ path: '/tmp/modeler-vscode-glyph.png' });
    await compile(source);
    // Hold an old capture across a worker restart. Its id collides with the
    // new worker's first capture; neither old pixels nor old revision may cross.
    await page.evaluate(() => {
      window.__holdCaptures = true;
    });
    await page.locator('#png').click();
    await page.waitForFunction(() => window.__captures.length === 1);
    await page.locator('#restart').click();
    await page.waitForFunction(() =>
      window.__events.some(
        (e) => e.type === 'compiled' && e.ok && e.revision === window.__revision,
      ),
    );
    await page.locator('#png').click();
    await page.waitForFunction(() => window.__captures.length === 2);
    await page.evaluate(() => {
      const c = window.__captures[0];
      c.resolve(new Uint8Array(c.w * c.h * 4));
    });
    await page.waitForTimeout(100);
    assert.equal(
      await page.evaluate(() =>
        window.__events.some((e) => e.type === 'exportData' && e.revision === window.__revision),
      ),
      false,
    );
    await page.evaluate(async () => {
      const c = window.__captures[1];
      c.resolve(await c.backend.capturePixels(c.w, c.h));
      window.__holdCaptures = false;
    });
    await page.waitForFunction(() =>
      window.__events.some((e) => e.type === 'exportData' && e.revision === window.__revision),
    );
    await page.selectOption('#backend', 'webgpu');
    await page.waitForFunction(
      () =>
        window.__events.some(
          (e) => e.type === 'compiled' && e.ok && e.revision === window.__revision,
        ) && !document.querySelector('#stl').disabled,
    );
    await page.locator('#scene').screenshot({ path: '/tmp/modeler-vscode-webgpu.png' });
    await page.evaluate(() => {
      window.__source = '__test_unresponsive_worker__';
      window.__compile();
    });
    await page.waitForFunction(() =>
      document.querySelector('#errors').textContent.includes('deadline'),
    );
    await page.evaluate((text) => {
      window.__source = text;
    }, source);
    await page.locator('#restart').click();
    await page.waitForFunction(
      () =>
        window.__events.some(
          (e) => e.type === 'compiled' && e.ok && e.revision === window.__revision,
        ) && !document.querySelector('#stl').disabled,
    );
    assert.deepEqual(errors, []);
    assert.equal(writes, 0);
    await context.close();
    console.log(
      'PASS [VSC-R003] [VSC-R004] [VSC-R005] [VSC-R006] [VSC-R007] [VSC-R008] [VSC-R010] GPU preview/exports/controls/fonts/timeout/recovery; no writes',
    );
  },
  async () => {
    await withCleanup(
      async () => session?.close(),
      () =>
        new Promise((resolve, reject) =>
          server.close((error) => (error ? reject(error) : resolve())),
        ),
    );
  },
);
