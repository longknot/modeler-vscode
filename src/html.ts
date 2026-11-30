function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );
}
export function previewHtml(assets: {
  script: string;
  worker: string;
  style: string;
  cspSource: string;
  nonce: string;
}): string {
  const { script, worker, style, cspSource, nonce } = Object.fromEntries(
    Object.entries(assets).map(([k, v]) => [k, escapeHtml(v)]),
  ) as typeof assets;
  return `<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'nonce-${nonce}'; style-src ${cspSource}; connect-src ${cspSource}; img-src ${cspSource} blob: data:; worker-src blob:;">
 <link rel="stylesheet" href="${style}"><title>Modeler Preview</title></head><body>
 <nav aria-label="Preview controls"><label>Renderer <select id="backend"><option value="webgl2">WebGL2</option><option value="webgpu">WebGPU</option><option value="pathtracer">WebGPU · ray tracing</option></select></label><button id="reset">Reset view</button><details id="actions-menu"><summary id="actions-toggle" aria-label="Preview actions" title="Preview actions"><span aria-hidden="true">⚙︎</span></summary><div id="action-items" role="group" aria-label="Preview actions"><button id="compile">Compile</button><button id="restart">Restart</button><button id="stl" disabled>Export STL</button><button id="png" disabled>Export PNG</button><button id="font">Open font</button><button id="presets-toggle" aria-controls="presets" aria-expanded="false" disabled><span>Presets</span><span class="submenu-chevron" aria-hidden="true">▸</span></button><div id="presets" role="group" aria-label="Presets" hidden></div></div></details></nav>
 <section id="parameters" aria-label="Parameters" hidden><div id="fields"></div></section>
 <details id="trace-controls" hidden><summary>Ray tracing settings</summary><div class="trace-fields"><label>Samples <select id="trace-samples"><option>16</option><option selected>64</option><option>256</option></select></label><label>Surface interactions <select id="trace-interactions"><option>1</option><option selected>3</option><option>6</option></select></label><output id="trace-progress" role="status" aria-live="polite">Starting…</output></div></details>
 <main><div id="viewport"><canvas id="scene" aria-label="3D model preview" tabindex="0"></canvas></div>
 <section id="animation" aria-label="Animation" hidden><button id="play">Play</button><input id="time" type="range" min="0" max="1" step=".01" value="0" aria-label="Animation time"><output id="clock">0.00s</output></section>
 <p id="status" role="status" aria-live="polite">Waiting for a Modeler document…</p><p id="font-status" role="status"></p><pre id="errors" role="alert" hidden></pre></main>
 <footer>Drag to orbit · Scroll to zoom · Fonts stay local</footer>
 <script nonce="${nonce}" src="${script}" data-worker="${worker}"></script></body></html>`;
}
