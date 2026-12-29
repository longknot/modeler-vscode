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
        api.onResolve({ filter: /^@longknot\/modeler\/render$/ }, () => ({
          path: 'renderer',
          namespace: 'test-renderer',
        }));
        api.onLoad({ filter: /.*/, namespace: 'test-renderer' }, () => ({
          contents: `
 import * as actual from ${JSON.stringify(resolve('node_modules/@longknot/modeler/dist/render.js'))};
 export const createWebGPUBackend=actual.createWebGPUBackend;
 export async function createWebGPUPathTracerBackend(canvas, options){
  window.__traceOptions=options;
  if(window.__traceFailure)throw Error('Injected WebGPU unavailable');
  if(window.__delayTraceFailure)await new Promise((_,reject)=>window.__rejectTrace=()=>reject(Error('Stale startup failure')));
  const backend=await actual.createWebGPUPathTracerBackend(canvas,options);
  if(window.__delayTrace){await new Promise(resolve=>window.__releaseTrace=resolve);}
  return new Proxy(backend,{get(target,key){
   if(key==='dispose')return ()=>{window.__traceDisposals=(window.__traceDisposals??0)+1;target.dispose();};
   if(key==='isAvailable')return ()=>!window.__traceLost && target.isAvailable();
   const value=Reflect.get(target,key);return typeof value==='function'?value.bind(target):value;
  }});
 }
 export function createWebGL2Backend(canvas, options){const backend=actual.createWebGL2Backend(canvas,window.__noMaterials?{}:options);return new Proxy(backend,{get(target,key){
  if(key==='uploadParts')return parts=>{
   const previous=window.__lastParts;
   window.__lastParts=parts;
   if(previous && parts[0]===previous[0] && parts[1]!==previous[1])window.__retained=true;
   return target.uploadParts(parts);
  };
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
          codicons: `${host}/media/codicon.css`,
          cspSource: host,
          nonce: 'testnonce',
        }),
      );
      return;
    }
    if (
      ![
        '/media/preview.js',
        '/media/model-worker.js',
        '/media/preview.css',
        '/media/codicon.css',
        '/media/codicon.ttf',
      ].includes(path)
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader(
      'Content-Type',
      path.endsWith('.ttf') ? 'font/ttf' : path.endsWith('.css') ? 'text/css' : 'text/javascript',
    );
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
const continuation = await readFile(
  new URL('./fixtures/continuation.mdg', import.meta.url),
  'utf8',
);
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
      window.__commands = [];
      const ActualWorker = window.Worker;
      window.Worker = class extends ActualWorker {
        postMessage(message, ...rest) {
          window.__commands.push(message.command);
          super.postMessage(message, ...rest);
        }
      };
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
    // [VSC-R023] Real font loading under CSP, beyond merely having icon classes.
    await page.waitForFunction(() =>
      window.__events.some((e) => e.type === 'iconStatus' && e.loaded),
    );
    assert.ok(
      await page.evaluate(() =>
        [...document.fonts].some(
          (font) => font.family.replaceAll('"', '') === 'codicon' && font.status === 'loaded',
        ),
      ),
    );
    assert.equal(await page.locator('#backend-settings-toggle').count(), 1);
    assert.equal(await page.locator('#reset .codicon-debug-restart').count(), 1);
    for (const selector of [
      '#parameters-toggle .codicon-settings',
      '#actions-toggle .codicon-gear',
      '#backend-settings-toggle .codicon-symbol-color',
      '#play-icon.codicon-play',
      '#reset .codicon-debug-restart',
    ]) {
      const glyph = await page.locator(selector).evaluate((node) => ({
        family: getComputedStyle(node).fontFamily,
        content: getComputedStyle(node, '::before').content,
      }));
      assert.ok(glyph.family.includes('codicon'));
      assert.ok(glyph.content !== 'none' && glyph.content !== '""');
    }
    // [VSC-R016] Compact visible toolbar keeps accessible names and tooltips.
    assert.equal(await page.getByText('Renderer', { exact: true }).count(), 0);
    assert.equal(await page.getByRole('combobox', { name: 'Renderer', exact: true }).count(), 1);
    assert.equal(await page.locator('#backend').getAttribute('title'), 'Renderer');
    assert.equal(await page.getByText('Reset view', { exact: true }).count(), 0);
    assert.equal(await page.getByRole('button', { name: 'Reset view', exact: true }).count(), 1);
    assert.equal(await page.locator('#reset').getAttribute('title'), 'Reset view');
    assert.equal(
      await page.locator('#reset .codicon-debug-restart').getAttribute('aria-hidden'),
      'true',
    );
    assert.equal(await page.locator('#play').getAttribute('aria-label'), 'Play');
    // [VSC-R025] Controls blend into each containing panel without losing focus.
    for (const selector of [
      '#reset',
      '#backend',
      '#parameters-toggle',
      '#backend-settings-toggle',
      '#actions-toggle',
      '#play',
    ]) {
      const styles = await page.locator(selector).evaluate((node) => ({
        border: getComputedStyle(node).borderTopWidth,
        background: getComputedStyle(node).backgroundColor,
      }));
      assert.equal(styles.border, '0px');
      assert.equal(styles.background, 'rgba(0, 0, 0, 0)');
    }
    await page.evaluate(() => {
      document.documentElement.style.setProperty('--vscode-menu-background', 'rgb(21, 31, 41)');
      document.documentElement.style.setProperty('--vscode-menu-foreground', 'rgb(221, 231, 241)');
    });
    const optionTheme = await page
      .locator('#backend option')
      .first()
      .evaluate((node) => ({
        background: getComputedStyle(node).backgroundColor,
        color: getComputedStyle(node).color,
      }));
    assert.deepEqual(optionTheme, { background: 'rgb(21, 31, 41)', color: 'rgb(221, 231, 241)' });
    await page.evaluate(() => {
      document.documentElement.style.removeProperty('--vscode-menu-background');
      document.documentElement.style.removeProperty('--vscode-menu-foreground');
    });
    await page.locator('#backend').focus();
    await page.keyboard.press('Tab');
    assert.equal(
      await page.locator('#reset').evaluate((node) => getComputedStyle(node).outlineWidth),
      '2px',
    );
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
    const action = async (id) => {
      if (!(await page.locator('#actions-menu').evaluate((node) => node.open)))
        await page.locator('#actions-toggle').click();
      await page.locator(`#${id}`).click();
      assert.equal(await page.locator('#actions-menu').evaluate((node) => node.open), false);
    };
    await compile(source);
    // [VSC-R018] Cog actions preserve disabled guards and support keyboard/dismissal.
    assert.equal(await page.locator('#actions-menu').count(), 1);
    assert.equal(await page.locator('#actions-menu').evaluate((node) => node.open), false);
    assert.equal(await page.locator('#stl').isHidden(), true);
    assert.equal(await page.locator('#animation').isHidden(), true);
    assert.equal(await page.locator('#parameters').isHidden(), true);
    assert.equal(await page.locator('#parameters-toggle').isDisabled(), true);
    assert.equal(await page.locator('#backend-settings-toggle').isDisabled(), true);
    await page.locator('#actions-toggle').focus();
    await page.keyboard.press('Enter');
    for (const id of ['compile', 'restart', 'stl', 'png', 'font']) {
      assert.equal(await page.locator(`#actions-menu #${id}`).count(), 1);
      assert.equal(await page.locator(`#${id}`).isVisible(), true);
      await page.keyboard.press('Tab');
      assert.equal(
        await page.locator(`#${id}`).evaluate((node) => node === document.activeElement),
        true,
      );
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#actions-menu').evaluate((node) => node.open), false);
    assert.equal(
      await page.locator('#actions-toggle').evaluate((node) => node === document.activeElement),
      true,
    );
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#actions-menu').evaluate((node) => node.open), true);
    await page.locator('#reset').click();
    await page.waitForFunction(() => window.__commands.some((command) => command.type === 'reset'));
    assert.equal(await page.locator('#actions-menu').evaluate((node) => node.open), false);
    assert.equal(await page.locator('#presets-toggle').isDisabled(), true);
    const revisionBeforeCompile = await page.evaluate(() => window.__revision);
    await action('compile');
    await page.waitForFunction(
      (rev) => window.__revision > rev && !document.querySelector('#stl').disabled,
      revisionBeforeCompile,
    );
    await action('font');
    assert.ok(
      await page.evaluate(() =>
        window.__events.some((e) => e.type === 'request' && e.action === 'font'),
      ),
    );
    // [VSC-R015] [VSC-R016] Compact primary controls and no duplicate filename.
    assert.equal(await page.locator('#name').count(), 0);
    assert.equal(await page.getByText('test.mdg', { exact: true }).count(), 0);
    assert.equal(await page.locator('#backend').isVisible(), true);
    await page.setViewportSize({ width: 320, height: 900 });
    await page.locator('#actions-toggle').click();
    const menuBox = await page.locator('#action-items').boundingBox();
    assert.ok(menuBox.x >= 0 && menuBox.x + menuBox.width <= 320);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 900, height: 1100 });
    // [VSC-R011] Exercise actual pointer capture, CSS dimensions and worker IPC.
    const box = await page.locator('#scene').boundingBox();
    await page.mouse.move(box.x + 30, box.y + 30);
    await page.mouse.down();
    await page.mouse.move(box.x + 70, box.y + 50);
    await page.mouse.up();
    await page.waitForFunction(() => window.__commands.some((c) => c.type === 'orbit'));
    const orbit = await page.evaluate(() => window.__commands.findLast((c) => c.type === 'orbit'));
    assert.ok(Math.abs(orbit.dx - 40 / box.width) < 0.001);
    assert.ok(Math.abs(orbit.dy + 20 / box.height) < 0.001);
    // [VSC-R004] A real worker seek preserves the rigid buffer through structured cloning.
    await compile(await readFile(new URL('./fixtures/linked-motion.mdg', import.meta.url), 'utf8'));
    await page.locator('#time').fill('1');
    await page.locator('#time').dispatchEvent('input');
    await page.waitForFunction(() => window.__retained === true);
    // [VSC-R014] A backend change must deliver a complete set to the new renderer.
    for (const technology of ['webgpu', 'webgl2']) {
      const before = await page.evaluate(() => window.__revision);
      await page.selectOption('#backend', technology);
      await page.waitForFunction(
        (old) => window.__events.some((e) => e.type === 'compiled' && e.ok && e.revision > old),
        before,
      );
      assert.equal(
        await page.evaluate(
          () => window.__commands.findLast((c) => c.type === 'compile').capabilities.technology,
        ),
        technology,
      );
    }
    // [VSC-R017] The shipped browser worker accepts continuation syntax and camera seek.
    await compile(continuation);
    assert.equal(await page.locator('#play').isVisible(), true);
    await page.locator('#time').fill('1');
    await page.locator('#time').dispatchEvent('input');
    await page.waitForFunction(() =>
      document.querySelector('#clock').textContent.startsWith('1.00'),
    );
    await page.locator('#time').fill('0');
    await page.locator('#time').dispatchEvent('input');
    await page.waitForFunction(() =>
      document.querySelector('#clock').textContent.startsWith('0.00'),
    );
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
    await page.locator('#actions-toggle').click();
    assert.equal(await page.locator('#png').isDisabled(), true);
    assert.equal(await page.locator('#stl').isDisabled(), true);
    await page.keyboard.press('Escape');
    await page.evaluate(() => {
      window.__failRenderer = false;
    });
    await compile(source);
    const visible = await page
      .locator('#scene')
      .screenshot({ path: '/tmp/modeler-vscode-preview.png' });
    assert.ok(visible.length > 3000);
    for (const format of ['stl', 'png']) {
      await action(format);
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
    const presetSource =
      'param float radius = 1 [.1, 2]\nparam float tint = .2 [0, 1]\nparam int count = 2 [1, 8]\nparam bool enabled = true\nparam enum style = matte { matte, glossy }\nparam float offset = 0\npreset SMALL { radius = .5 }\npreset VERY_LONG_PRESET_NAME_TO_CHECK_NARROW_SUBMENU_WRAPPING { radius = 1.8 }\nduration 2\nstartshape MAIN\nrule MAIN { R 1 G $tint BALL { s $radius } }';
    await compile(presetSource);
    await page.bringToFront();
    // [VSC-R021] Hidden by default; toggle immediately left of cog, stable canvas.
    assert.equal(await page.locator('#parameters').isHidden(), true);
    const toggleBox = await page.locator('#parameters-toggle').boundingBox();
    const cogBox = await page.locator('#actions-toggle').boundingBox();
    assert.ok(toggleBox.x + toggleBox.width <= cogBox.x);
    const sceneBeforePanel = await page.locator('#scene').boundingBox();
    await page.locator('#parameters-toggle').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#parameters').isVisible(), true);
    assert.equal(
      await page
        .locator('input[aria-label="radius"]')
        .evaluate((node) => node === document.activeElement),
      true,
    );
    assert.deepEqual(await page.locator('#scene').boundingBox(), sceneBeforePanel);
    const panelBox = await page.locator('#parameters').boundingBox();
    assert.ok(
      panelBox.x >= sceneBeforePanel.x &&
        panelBox.x + panelBox.width <= sceneBeforePanel.x + sceneBeforePanel.width,
    );
    assert.ok(
      panelBox.y >= sceneBeforePanel.y &&
        panelBox.y + panelBox.height <= sceneBeforePanel.y + sceneBeforePanel.height,
    );
    // [VSC-R022] Sliders and exact fields share metadata and commit once on change.
    const radiusSlider = page.getByRole('slider', { name: 'radius slider', exact: true });
    assert.equal(await radiusSlider.getAttribute('min'), '0.1');
    assert.equal(await radiusSlider.getAttribute('max'), '2');
    assert.equal(await radiusSlider.getAttribute('step'), 'any');
    assert.equal(
      await page.getByRole('slider', { name: 'count slider', exact: true }).getAttribute('step'),
      '1',
    );
    assert.equal(
      await page.getByRole('slider', { name: 'offset slider', exact: true }).getAttribute('min'),
      '-1',
    );
    assert.equal(
      await page.locator('input[aria-label="enabled"]').getAttribute('type'),
      'checkbox',
    );
    assert.equal(await page.locator('select[aria-label="style"]').inputValue(), 'matte');
    const requestCount = await page.evaluate(
      () => window.__events.filter((e) => e.type === 'params').length,
    );
    await radiusSlider.evaluate((node) => {
      node.value = '1.2';
      node.dispatchEvent(new Event('input', { bubbles: true }));
    });
    assert.equal(await page.locator('input[aria-label="radius"]').inputValue(), '1.2');
    assert.equal(
      await page.evaluate(() => window.__events.filter((e) => e.type === 'params').length),
      requestCount,
    );
    await radiusSlider.dispatchEvent('change');
    await page.waitForFunction(
      (n) =>
        window.__events.filter((e) => e.type === 'params').length === n + 1 &&
        !document.querySelector('#stl').disabled,
      requestCount,
    );
    assert.equal(await radiusSlider.inputValue(), '1.2');
    assert.equal(await page.locator('#parameters').isVisible(), true);
    await radiusSlider.focus();
    for (let key = 0; key < 2; key++) {
      const previous = await page.evaluate(
        () => window.__events.filter((e) => e.type === 'params').length,
      );
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(
        (n) =>
          window.__events.filter((e) => e.type === 'params').length > n &&
          !document.querySelector('#stl').disabled,
        previous,
      );
      assert.equal(await radiusSlider.evaluate((node) => node === document.activeElement), true);
    }
    // A background webview must not reclaim control focus after a delayed compile.
    await page.evaluate(() => {
      document.hasFocus = () => false;
    });
    const blurredRequests = await page.evaluate(
      () => window.__events.filter((e) => e.type === 'params').length,
    );
    await radiusSlider.evaluate((node) => {
      node.value = '1.3';
      node.dispatchEvent(new Event('input', { bubbles: true }));
      node.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await page.waitForFunction(
      (n) =>
        window.__events.filter((e) => e.type === 'params').length > n &&
        !document.querySelector('#stl').disabled,
      blurredRequests,
    );
    assert.equal(await radiusSlider.evaluate((node) => node === document.activeElement), false);
    await page.evaluate(() => {
      document.hasFocus = Document.prototype.hasFocus;
    });
    await radiusSlider.focus();
    const orbitCount = await page.evaluate(
      () => window.__commands.filter((c) => c.type === 'orbit').length,
    );
    const rangeBox = await radiusSlider.boundingBox();
    await page.mouse.move(rangeBox.x + 10, rangeBox.y + rangeBox.height / 2);
    await page.mouse.down();
    await page.mouse.move(rangeBox.x + rangeBox.width / 2, rangeBox.y + rangeBox.height / 2);
    await page.mouse.up();
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    assert.equal(
      await page.evaluate(() => window.__commands.filter((c) => c.type === 'orbit').length),
      orbitCount,
    );
    await page.locator('input[aria-label="enabled"]').uncheck();
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    await page.locator('select[aria-label="style"]').selectOption('glossy');
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    await page.locator('#parameters-close').click();
    assert.equal(await page.locator('#parameters').isHidden(), true);
    assert.equal(
      await page.locator('#parameters-toggle').evaluate((node) => node === document.activeElement),
      true,
    );
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#parameters').isVisible(), true);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#parameters').isHidden(), true);
    await page.locator('#parameters-toggle').click();
    // [VSC-R019] Playback is below the canvas, above status, visible without hover.
    assert.equal(await page.locator('#play').isVisible(), true);
    const canvasBox = await page.locator('#scene').boundingBox();
    const playbackBox = await page.locator('#animation').boundingBox();
    const statusBox = await page.locator('#status').boundingBox();
    assert.ok(playbackBox.y >= canvasBox.y + canvasBox.height);
    assert.ok(playbackBox.y - canvasBox.y - canvasBox.height <= 12);
    assert.ok(playbackBox.y + playbackBox.height <= statusBox.y);
    await page.setViewportSize({ width: 320, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const narrowCanvas = await page.locator('#scene').boundingBox();
    const narrowPanel = await page.locator('#parameters').boundingBox();
    assert.ok(
      narrowPanel.x >= narrowCanvas.x &&
        narrowPanel.x + narrowPanel.width <= narrowCanvas.x + narrowCanvas.width,
    );
    assert.ok(narrowPanel.y + narrowPanel.height <= narrowCanvas.y + narrowCanvas.height);
    assert.ok(
      await page.locator('#parameters').evaluate((node) => node.scrollHeight > node.clientHeight),
    );
    await page.screenshot({ path: '/tmp/modeler-vscode-parameter-panel.png', fullPage: true });
    const narrowPlayback = await page.locator('#animation').boundingBox();
    assert.ok(narrowPlayback.y >= narrowCanvas.y + narrowCanvas.height);
    assert.ok(narrowPlayback.x >= 0 && narrowPlayback.x + narrowPlayback.width <= 320);
    await page.screenshot({ path: '/tmp/modeler-vscode-actions-playback.png', fullPage: true });
    await page.setViewportSize({ width: 900, height: 1100 });
    // [VSC-R020] Presets are a keyboard-operable nested cog submenu.
    assert.equal(await page.locator('#parameters #presets').count(), 0);
    await page.locator('input[aria-label="tint"]').fill('.8');
    await page.locator('input[aria-label="tint"]').press('Tab');
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    await page.locator('#actions-toggle').click();
    assert.equal(await page.locator('#presets-toggle').isEnabled(), true);
    await page.locator('#presets-toggle').focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#presets').isVisible(), true);
    await page.keyboard.press('Tab');
    assert.equal(
      await page
        .getByRole('button', { name: 'SMALL', exact: true })
        .evaluate((node) => node === document.activeElement),
      true,
    );
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#presets').isHidden(), true);
    assert.equal(await page.locator('#actions-menu').evaluate((node) => node.open), true);
    assert.equal(
      await page.locator('#presets-toggle').evaluate((node) => node === document.activeElement),
      true,
    );
    await page.keyboard.press('Space');
    assert.equal(await page.locator('#presets').isVisible(), true);
    await page.locator('#reset').click();
    assert.equal(await page.locator('#actions-menu').evaluate((node) => node.open), false);
    await page.locator('#actions-toggle').click();
    assert.equal(await page.locator('#presets').isHidden(), true);
    await page.locator('#presets-toggle').click();
    await page.setViewportSize({ width: 320, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const submenuBox = await page.locator('#presets').boundingBox();
    assert.ok(submenuBox.x >= 0 && submenuBox.x + submenuBox.width <= 320);
    await page.screenshot({ path: '/tmp/modeler-vscode-presets-submenu.png', fullPage: true });
    await page.setViewportSize({ width: 900, height: 1100 });
    await page.getByRole('button', { name: 'SMALL', exact: true }).click();
    assert.equal(await page.locator('#actions-menu').evaluate((node) => node.open), false);
    assert.equal(await page.locator('#presets').isHidden(), true);
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    assert.equal(await page.locator('input[aria-label="radius"]').inputValue(), '0.5');
    assert.equal(
      await page.getByRole('slider', { name: 'radius slider', exact: true }).inputValue(),
      '0.5',
    );
    assert.equal(await page.locator('#parameters').isVisible(), true);
    assert.equal(await page.locator('input[aria-label="tint"]').inputValue(), '0.8');
    assert.equal(await page.evaluate(() => window.__source), presetSource);
    await page.evaluate(() => {
      window.__source = 'rule BROKEN {';
      window.__compile();
    });
    await page.waitForFunction(() =>
      window.__events.some(
        (e) => e.type === 'compiled' && !e.ok && e.revision === window.__revision,
      ),
    );
    // Stale metadata stays inspectable, with a focusable Close fallback.
    await page.locator('#parameters-toggle').click();
    assert.equal(await page.locator('#parameters').isVisible(), true);
    assert.equal(
      await page.locator('#parameters-close').evaluate((node) => node === document.activeElement),
      true,
    );
    assert.equal(await page.locator('input[aria-label="radius"]').isDisabled(), true);
    await page.keyboard.press('Escape');
    assert.equal(
      await page.locator('#parameters-toggle').evaluate((node) => node === document.activeElement),
      true,
    );
    await page.locator('#actions-toggle').click();
    assert.equal(await page.locator('#presets-toggle').isDisabled(), true);
    await page.keyboard.press('Escape');
    await compile(source);
    assert.equal(await page.locator('#presets-toggle').isDisabled(), true);
    assert.equal(await page.locator('#presets button').count(), 0);
    await compile(presetSource);
    assert.equal(await page.locator('#parameters').isHidden(), true);
    await page.locator('#parameters-toggle').click();
    assert.equal(await page.locator('input[aria-label="radius"]').inputValue(), '1');
    assert.equal(await page.locator('input[aria-label="tint"]').inputValue(), '0.2');
    assert.equal(await page.locator('input[aria-label="radius"]').isVisible(), true);
    await page.locator('input[aria-label="radius"]').fill('1.5');
    await page.locator('input[aria-label="radius"]').press('Tab');
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    assert.equal(
      await page.getByRole('slider', { name: 'radius slider', exact: true }).inputValue(),
      '1.5',
    );
    await page.locator('#time').fill('1');
    await page.locator('#time').dispatchEvent('input');
    await page.waitForFunction(() =>
      document.querySelector('#clock').textContent.startsWith('1.00'),
    );
    await page.locator('#play').click();
    assert.equal(await page.locator('#play').getAttribute('aria-label'), 'Pause');
    assert.equal(await page.locator('#play').getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#play-icon.codicon-debug-pause').count(), 1);
    await page.waitForTimeout(80);
    await page.locator('#play').click();
    assert.equal(await page.locator('#play').getAttribute('aria-label'), 'Play');
    assert.equal(await page.locator('#play').getAttribute('title'), 'Play');
    assert.equal(await page.locator('#play-icon.codicon-play').count(), 1);
    await page.locator('#time').fill('1.95');
    await page.locator('#time').dispatchEvent('input');
    await page.waitForFunction(() =>
      document.querySelector('#clock').textContent.startsWith('1.95'),
    );
    await page.locator('#play').click();
    await page.waitForFunction(
      () =>
        document.querySelector('#clock').textContent.startsWith('2.00') &&
        document.querySelector('#play').getAttribute('aria-label') === 'Play',
    );
    assert.equal(await page.locator('#play-icon.codicon-play').count(), 1);
    await page.screenshot({ path: '/tmp/modeler-vscode-codicons.png', fullPage: true });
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
    await action('png');
    await page.waitForFunction(() => window.__captures.length === 1);
    await action('restart');
    await page.waitForFunction(() =>
      window.__events.some(
        (e) => e.type === 'compiled' && e.ok && e.revision === window.__revision,
      ),
    );
    await action('png');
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
    // [VSC-R012] [VSC-R013] Actual progressive tracer, controls and scene PNG.
    await page.evaluate(() => {
      document.querySelector('#viewport').style.width = '192px';
    });
    await page.selectOption('#backend', 'pathtracer');
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    // [VSC-R024] Backend settings use a default-hidden right-scene overlay.
    assert.equal(await page.locator('#trace-controls').isHidden(), true);
    assert.equal(await page.locator('#trace-samples').isHidden(), true);
    const rayToggle = page.locator('#backend-settings-toggle');
    assert.equal(await rayToggle.isEnabled(), true);
    const sceneBeforeBackendPanel = await page.locator('#scene').boundingBox();
    await rayToggle.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#trace-samples').isVisible(), true);
    assert.equal(
      await page.locator('#trace-samples').evaluate((node) => node === document.activeElement),
      true,
    );
    assert.deepEqual(await page.locator('#scene').boundingBox(), sceneBeforeBackendPanel);
    assert.equal(await page.locator('#trace-suppress-fresnel').isChecked(), false);
    const optionsBeforeToggle = await page.evaluate(() => window.__traceOptions);
    const disposalsBeforeToggle = await page.evaluate(() => window.__traceDisposals ?? 0);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#trace-controls').isHidden(), true);
    assert.equal(await rayToggle.evaluate((node) => node === document.activeElement), true);
    await page.keyboard.press('Space');
    await page.locator('#backend-settings-close').click();
    assert.equal(await page.locator('#trace-controls').isHidden(), true);
    await rayToggle.click();
    assert.equal(await page.evaluate(() => window.__traceDisposals ?? 0), disposalsBeforeToggle);
    assert.deepEqual(await page.evaluate(() => window.__traceOptions), optionsBeforeToggle);
    await page.setViewportSize({ width: 320, height: 900 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const narrowRayPanel = await page.locator('#trace-controls').boundingBox();
    const narrowRayScene = await page.locator('#scene').boundingBox();
    assert.ok(
      narrowRayPanel.x >= narrowRayScene.x &&
        narrowRayPanel.x + narrowRayPanel.width <= narrowRayScene.x + narrowRayScene.width,
    );
    assert.ok(
      narrowRayPanel.y >= narrowRayScene.y &&
        narrowRayPanel.y + narrowRayPanel.height <= narrowRayScene.y + narrowRayScene.height,
    );
    await page.screenshot({ path: '/tmp/modeler-vscode-backend-overlay.png', fullPage: true });
    await page.setViewportSize({ width: 900, height: 1100 });
    await page.selectOption('#trace-samples', '16');
    await page.selectOption('#trace-interactions', '6');
    await page.waitForFunction(
      () =>
        !document.querySelector('#stl').disabled &&
        document.querySelector('#trace-progress').dataset.complete === 'true' &&
        document.querySelector('#trace-progress').textContent.includes('16 / 16'),
    );
    assert.equal(await page.locator('#trace-controls').isVisible(), true);
    const options = await page.evaluate(() => window.__traceOptions);
    assert.equal(options.previewSamples, 16);
    assert.equal(options.captureSamples, 16);
    assert.equal(options.maxSurfaceInteractions, 6);
    assert.equal(options.suppressFresnel, false);
    // [VSC-R012] Fresnel suppression recreates the backend and retains the overlay.
    const beforeFresnelDisposals = await page.evaluate(() => window.__traceDisposals ?? 0);
    await page.locator('#trace-suppress-fresnel').check();
    await page.waitForFunction(
      () =>
        window.__traceOptions?.suppressFresnel === true &&
        !document.querySelector('#stl').disabled &&
        document.querySelector('#trace-progress').dataset.complete === 'true',
    );
    assert.ok((await page.evaluate(() => window.__traceDisposals ?? 0)) > beforeFresnelDisposals);
    assert.equal(await page.locator('#trace-controls').isVisible(), true);
    assert.equal(await page.locator('#trace-samples').inputValue(), '16');
    assert.equal(await page.locator('#trace-interactions').inputValue(), '6');
    assert.equal(await page.locator('#backend').inputValue(), 'pathtracer');
    await compile(source);
    assert.equal(await page.locator('#trace-suppress-fresnel').isChecked(), true);
    await page.evaluate(() => {
      window.__events = [];
    });
    await action('png');
    await page.waitForFunction(() =>
      window.__events.some((e) => e.type === 'exportData' && e.format === 'png'),
    );
    assert.equal(await page.evaluate(() => window.__traceOptions.suppressFresnel), true);
    await page.locator('#trace-suppress-fresnel').uncheck();
    await page.waitForFunction(
      () =>
        window.__traceOptions?.suppressFresnel === false &&
        !document.querySelector('#stl').disabled,
    );
    await compile(source);
    assert.equal(await page.locator('#trace-controls').isVisible(), true);
    // [VSC-R014] Explicit materials exercise worker capability negotiation.
    // [VSC-R014] Refreshed bundled backend accepts smooth dielectric paths.
    await compile(
      'startshape MAIN\ncamerarule C\ncameratarget T\nrule C { FRAME {z 6} }\nrule T { FRAME {} }\nrule MAIN { MATERIAL {glossiness 1 transmission 1 ior 1.5} BALL MATERIAL {glossiness 1 transmission 0 emission 4 0 0} BALL {z -3 s .6} }',
    );
    await page.waitForFunction(
      () => document.querySelector('#trace-progress').dataset.complete === 'true',
    );
    assert.equal(await page.locator('#png').isEnabled(), true);
    const materialSource =
      'param float radius = 1 [.1, 2]\nstartshape MAIN\nrule MAIN { MATERIAL { basecolor .9 .7 .2 reflectivity .2 } BALL { s $radius } }';
    await compile(materialSource);
    const advertised = await page.evaluate(
      () => window.__commands.findLast((c) => c.type === 'compile').capabilities,
    );
    assert.ok(advertised.supportedMaterialModels.includes('surface-v1'));
    await page.locator('#parameters-toggle').click();
    assert.equal(await page.locator('#trace-controls').isHidden(), true);
    assert.equal(await page.locator('input[aria-label="radius"]').isVisible(), true);
    await page.locator('input[aria-label="radius"]').fill('1.25');
    await page.locator('input[aria-label="radius"]').press('Tab');
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    await rayToggle.click();
    assert.equal(await page.locator('#parameters').isHidden(), true);
    assert.equal(await page.locator('#trace-controls').isVisible(), true);
    await page.keyboard.press('Escape');
    await action('restart');
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    const checkMaterialPNG = async (technology) => {
      await page.evaluate(() => {
        window.__events = [];
      });
      await action('png');
      await page.waitForFunction(() =>
        window.__events.some((e) => e.type === 'exportData' && e.format === 'png'),
      );
      const png = await page.evaluate(
        () => window.__events.findLast((e) => e.type === 'exportData').data,
      );
      const bytes = Buffer.from(png, 'base64');
      assert.equal(bytes.readUInt32BE(16), 128);
      const colors = await page.evaluate(async (data) => {
        const image = await createImageBitmap(
          new Blob([Uint8Array.from(atob(data), (c) => c.charCodeAt(0))]),
        );
        const canvas = new OffscreenCanvas(128, 128);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(image, 0, 0);
        const rgba = ctx.getImageData(0, 0, 128, 128).data;
        let colored = 0;
        for (let i = 0; i < rgba.length; i += 4)
          if (rgba[i] > rgba[i + 2] * 1.2 && rgba[i] > 40) colored++;
        return colored;
      }, png);
      assert.ok(colors > 100, `${technology} PNG has only ${colors} model pixels`);
      await writeFile(`/tmp/modeler-vscode-${technology}-material.png`, bytes);
    };
    const named = `startshape MAIN
MATERIAL Gold { basecolor .9 .7 .2 reflectivity .2 }
rule MAIN { MATERIAL Gold BALL }`;
    await compile(named);
    for (const technology of ['webgl2', 'webgpu']) {
      const before = await page.evaluate(() => window.__revision);
      await page.selectOption('#backend', technology);
      await page.waitForFunction(
        (old) => window.__events.some((e) => e.type === 'compiled' && e.ok && e.revision > old),
        before,
      );
      const caps = await page.evaluate(
        () => window.__commands.findLast((c) => c.type === 'compile').capabilities,
      );
      assert.equal(caps.technology, technology);
      assert.ok(caps.supportedMaterialModels.includes('surface-v1'));
      await checkMaterialPNG(technology);
    }
    // A renderer without material support must still reject the same source.
    await page.evaluate(() => {
      window.__noMaterials = true;
    });
    await page.selectOption('#backend', 'webgl2');
    await page.waitForFunction(() =>
      document.querySelector('#errors').textContent.includes('surface-v1'),
    );
    assert.equal(await page.locator('#png').isDisabled(), true);
    await page.evaluate(() => {
      window.__noMaterials = false;
    });
    await page.selectOption('#backend', 'pathtracer');
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    assert.equal(await page.locator('#trace-controls').isHidden(), true);
    assert.equal(await page.locator('#trace-samples').inputValue(), '16');
    await rayToggle.click();
    await page.locator('#backend-settings-close').click();
    await compile(materialSource);
    assert.equal(await page.locator('#trace-controls').isHidden(), true);
    await page.screenshot({ path: '/tmp/modeler-vscode-compact-collapsed.png', fullPage: true });
    await checkMaterialPNG('ray');
    await compile(source);
    await page.evaluate(() => {
      window.__traceLost = true;
    });
    await page.waitForFunction(() =>
      document.querySelector('#errors').textContent.includes('device unavailable'),
    );
    assert.equal(await page.locator('#png').isDisabled(), true);
    await page.evaluate(() => {
      window.__traceLost = false;
      window.__traceFailure = true;
    });
    await rayToggle.click();
    await page.selectOption('#trace-samples', '64');
    await page.waitForFunction(() =>
      document.querySelector('#errors').textContent.includes('Injected WebGPU unavailable'),
    );
    assert.equal(await page.locator('#png').isDisabled(), true);
    // Superseded async creations must dispose without replacing the new renderer.
    await page.evaluate(() => {
      window.__traceFailure = false;
      window.__delayTrace = true;
    });
    await page.selectOption('#trace-samples', '16');
    await page.waitForFunction(() => typeof window.__releaseTrace === 'function');
    await page.selectOption('#backend', 'webgl2');
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    const disposals = await page.evaluate(() => window.__traceDisposals);
    await page.evaluate(() => {
      window.__releaseTrace();
      window.__delayTrace = false;
    });
    await page.waitForFunction((n) => window.__traceDisposals > n, disposals);
    assert.equal(await page.locator('#trace-controls').isHidden(), true);
    assert.equal(await rayToggle.isDisabled(), true);
    assert.equal(await page.locator('#png').isEnabled(), true);
    await page.evaluate(() => {
      window.__delayTraceFailure = true;
    });
    await page.selectOption('#backend', 'pathtracer');
    await page.waitForFunction(() => typeof window.__rejectTrace === 'function');
    await page.selectOption('#backend', 'webgl2');
    await page.waitForFunction(() => !document.querySelector('#stl').disabled);
    await page.evaluate(() => {
      window.__rejectTrace();
    });
    await page.waitForTimeout(100);
    assert.equal(await page.locator('#errors').isHidden(), true);
    assert.equal(await page.locator('#png').isEnabled(), true);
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
    await action('restart');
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
      'PASS [VSC-R003] [VSC-R004] [VSC-R005] [VSC-R006] [VSC-R007] [VSC-R008] [VSC-R010] [VSC-R011] [VSC-R012] [VSC-R013] [VSC-R014] [VSC-R015] [VSC-R016] [VSC-R017] [VSC-R018] [VSC-R019] [VSC-R020] [VSC-R021] [VSC-R022] [VSC-R023] [VSC-R024] [VSC-R025] GPU preview/exports/controls/fonts/timeout/recovery; no writes',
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
