import type { GeometryBuffers, ParamValue } from '@longknot/modeler';
import {
  type RenderBackend,
  type RenderFrame,
  type WebGPUPathTracerBackend,
  createWebGL2Backend,
  createWebGPUBackend,
  createWebGPUPathTracerBackend,
} from '@longknot/modeler/render';
import { previewFrame } from './lighting.js';
import type { HostMessage, ModelState, RuntimeCommand, RuntimeEvent } from './messages.js';
import { installOrbit } from './orbit.js';
import { parameterRange } from './parameter-ranges.js';
declare function acquireVsCodeApi(): { postMessage(message: unknown): void };
const bridge = acquireVsCodeApi();
const workerSource = (document.currentScript as HTMLScriptElement).dataset.worker;
function el<T extends HTMLElement>(id: string): T {
  const e = document.getElementById(id);
  if (!e) throw Error(`Missing ${id}`);
  return e as T;
}
const status = el('status');
const errors = el('errors');
let worker: Worker | null = null;
let renderer: RenderBackend | null = null;
let tracer: WebGPUPathTracerBackend | null = null;
let traceTimer: ReturnType<typeof setTimeout> | undefined;
let revision = 0;
let operation = 0;
let timeoutMs = 10000;
let resolution = 1024;
let source = '';
let compiled = false;
let playing = false;
let backendGeneration = 0;
let selectedTechnology = '';
let workerGeneration = 0;
let geometry: GeometryBuffers | null = null;
let mixed: { revision: number; parts: GeometryBuffers[] } | null = null;
let frame: RenderFrame | null = null;
let values: Record<string, ParamValue> = {};
let pendingParameterFocus: string | null = null;
let rendererFailure = '';
let acceptedGeometry = false;
let acceptedFrame = false;
function resetAcceptance() {
  rendererFailure = '';
  acceptedGeometry = false;
  acceptedFrame = false;
}
function requireRenderer() {
  if (!renderer || !renderer.isAvailable())
    throw Error('Renderer unavailable. Select a renderer and compile again.');
  return renderer;
}
function renderFailure(error: unknown) {
  rendererFailure = error instanceof Error ? error.message : String(error);
  fail(rendererFailure);
}
const timers = new Map<number, ReturnType<typeof setTimeout>>();
let heartbeat: ReturnType<typeof setTimeout> | undefined;
const post = (value: unknown) => bridge.postMessage(value);
function enable(value: boolean) {
  compiled = value;
  for (const id of ['stl', 'png']) el<HTMLButtonElement>(id).disabled = !value;
  for (const input of el('fields').querySelectorAll<HTMLInputElement | HTMLSelectElement>(
    'input,select',
  ))
    input.disabled =
      !value ||
      (input instanceof HTMLInputElement && input.type === 'range' && input.min === input.max);
  el<HTMLButtonElement>('parameters-toggle').disabled = el('fields').childElementCount === 0;
  el<HTMLButtonElement>('presets-toggle').disabled =
    !value || el('presets').childElementCount === 0;
  for (const button of el('presets').querySelectorAll('button')) button.disabled = !value;
  if (!value) closePresets();
}
function setPlaying(value: boolean) {
  playing = value;
  const label = value ? 'Pause' : 'Play';
  el('play').setAttribute('aria-label', label);
  el('play').title = label;
  el('play').setAttribute('aria-pressed', String(value));
  el('play-icon').className = `codicon codicon-${value ? 'debug-pause' : 'play'}`;
}
function clearHeartbeat() {
  if (heartbeat !== undefined) clearTimeout(heartbeat);
  heartbeat = undefined;
}
function fail(message: string) {
  rendererFailure = message;
  status.textContent = 'Preview stopped';
  errors.hidden = false;
  errors.textContent = message;
  enable(false);
  post({ type: 'runtimeError', revision, message: message.slice(0, 9999) });
}
function stopWorker(message: string) {
  worker?.terminate();
  worker = null;
  workerGeneration++;
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  setPlaying(false);
  clearHeartbeat();

  el('font-status').textContent = 'Font bindings cleared. Select the font again after restart.';
  fail(`${message} Use Restart or Compile to try again.`);
}
function watchPlayback() {
  clearHeartbeat();
  if (playing)
    heartbeat = setTimeout(() => stopWorker('Playback exceeded the worker deadline.'), timeoutMs);
}
function send(command: RuntimeCommand) {
  if (!worker) {
    fail('The model worker is stopped. Choose Restart.');
    return;
  }
  const id = ++operation;
  timers.set(
    id,
    setTimeout(() => stopWorker('The model worker exceeded its deadline.'), timeoutMs),
  );
  // The worker bridge must describe the actual renderer for material validation.
  let outgoing = command;
  if (command.type === 'compile') {
    const capabilities = renderer?.getCapabilities?.();
    outgoing = {
      ...command,
      ...(capabilities ? { capabilities } : {}),
      supportsParts: typeof renderer?.uploadParts === 'function',
    };
  }
  worker.postMessage({ id, command: outgoing });
}
async function startWorker() {
  const generation = ++workerGeneration;
  worker?.terminate();
  worker = null;
  for (const t of timers.values()) clearTimeout(t);
  timers.clear();
  clearHeartbeat();
  setPlaying(false);
  if (!workerSource) throw Error('Missing bundled model worker');
  const response = await fetch(workerSource);
  if (!response.ok) throw Error('Cannot load bundled model worker');
  const url = URL.createObjectURL(await response.blob());
  const next = new Worker(url);
  URL.revokeObjectURL(url);
  if (generation !== workerGeneration) {
    next.terminate();
    return false;
  }
  worker = next;
  next.onerror = (e) => {
    if (worker === next) stopWorker(e.message || 'Model worker failed.');
  };
  next.onmessage = (e) => {
    if (worker !== next) return;
    const event = e.data as RuntimeEvent | { type: 'ack'; id: number; revision: number };
    if (event.type === 'ack') {
      const timer = timers.get(event.id);
      if (timer) clearTimeout(timer);
      timers.delete(event.id);
      return;
    }
    if (event.revision !== revision) return;
    void onRuntime(event).catch((error) => renderFailure(error));
  };
  return true;
}
function base64(bytes: Uint8Array) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
function fields(state: ModelState) {
  if (state.params.length === 0) closeParameters();
  const container = el('fields');
  container.replaceChildren();
  values = {};
  for (const parameter of state.params) {
    const group = document.createElement('div');
    group.className = 'parameter-control';
    const label = document.createElement('label');
    const caption = document.createElement('span');
    caption.textContent = parameter.name;
    label.append(caption);
    const current = state.values[parameter.name] ?? parameter.defaultValue;
    values[parameter.name] = current;
    let input: HTMLInputElement | HTMLSelectElement;
    if (parameter.type === 'enum') {
      const select = document.createElement('select');
      for (const value of parameter.items ?? []) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value;
        select.append(option);
      }
      select.value = String(current);
      input = select;
    } else {
      const field = document.createElement('input');
      field.type = parameter.type === 'bool' ? 'checkbox' : 'number';
      if (parameter.type === 'bool') field.checked = Boolean(current);
      else {
        field.value = String(current);
        field.step = parameter.type === 'int' ? '1' : 'any';
        if (parameter.min !== null) field.min = String(parameter.min);
        if (parameter.max !== null) field.max = String(parameter.max);
      }
      input = field;
    }
    input.setAttribute('aria-label', parameter.name);
    input.dataset.parameterControl = `field:${parameter.name}`;
    const commit = (control: HTMLElement) => {
      pendingParameterFocus =
        document.activeElement === control ? (control.dataset.parameterControl ?? null) : null;
      values[parameter.name] =
        input instanceof HTMLInputElement && input.type === 'checkbox'
          ? input.checked
          : parameter.type === 'enum'
            ? input.value
            : Number(input.value);
      enable(false);
      post({ type: 'params', revision, params: values });
    };
    label.append(input);
    group.append(label);
    if (parameter.type === 'int' || parameter.type === 'float') {
      const range = parameterRange(parameter.type, Number(current), parameter.min, parameter.max);
      const slider = document.createElement('input');
      slider.type = 'range';
      slider.min = String(range.min);
      slider.max = String(range.max);
      slider.step = range.step;
      slider.value = String(current);
      slider.disabled = range.min === range.max;
      slider.dataset.parameterControl = `slider:${parameter.name}`;
      slider.setAttribute('aria-label', `${parameter.name} slider`);
      slider.addEventListener('input', () => {
        input.value = slider.value;
      });
      slider.addEventListener('change', () => {
        input.value = slider.value;
        commit(slider);
      });
      input.addEventListener('input', () => {
        if (input.value !== '' && Number.isFinite(Number(input.value))) slider.value = input.value;
      });
      group.append(slider);
    }
    input.addEventListener('change', () => commit(input));
    container.append(group);
  }
  if (
    pendingParameterFocus &&
    !el('parameters').hidden &&
    document.hasFocus() &&
    document.activeElement === document.body
  ) {
    const control = [
      ...container.querySelectorAll<HTMLInputElement | HTMLSelectElement>(
        '[data-parameter-control]',
      ),
    ].find((element) => element.dataset.parameterControl === pendingParameterFocus);
    control?.focus({ preventScroll: true });
  }
  pendingParameterFocus = null;
  const presets = el('presets');
  closePresets();
  presets.replaceChildren();
  for (const [name, selected] of Object.entries(state.presets)) {
    const button = document.createElement('button');
    button.textContent = name;
    button.addEventListener('click', () => {
      closeActions(true);
      enable(false);
      post({ type: 'params', revision, params: { ...values, ...selected } });
    });
    presets.append(button);
  }
  el('animation').hidden = state.duration <= 0;
  el<HTMLInputElement>('time').max = String(Math.max(0, state.duration));
}
async function onRuntime(event: RuntimeEvent) {
  switch (event.type) {
    case 'parts': {
      const backend = requireRenderer();
      if (!backend.uploadParts) throw Error('This renderer cannot submit mixed geometry.');
      const previous = mixed?.revision === event.revision ? mixed.parts : [];
      const parts = event.parts.map((part, i) => {
        const buffer = part ?? previous[i];
        if (!buffer) throw Error('Missing retained geometry. Compile again.');
        return buffer;
      });
      backend.uploadParts(parts);
      mixed = { revision: event.revision, parts };
      geometry = null;
      acceptedGeometry = true;
      break;
    }
    case 'geometry':
      requireRenderer().upload(event.buffers);
      geometry = event.buffers;
      mixed = null;
      acceptedGeometry = true;
      break;
    case 'frame':
      frame = event.frame;
      requireRenderer().render(previewFrame(frame, geometry, tracer !== null));
      acceptedFrame = true;
      break;
    case 'compiled': {
      const accepted =
        event.ok &&
        !rendererFailure &&
        acceptedGeometry &&
        acceptedFrame &&
        renderer?.isAvailable() === true;
      if (event.state) fields(event.state);
      enable(accepted);
      const issues =
        event.ok && !accepted
          ? [
              {
                code: 'VSC-E003',
                message: rendererFailure || 'The renderer did not accept this model.',
                start: 0,
                end: 0,
              },
            ]
          : event.issues;
      const meshes = geometry ? [geometry] : (mixed?.parts ?? []);
      const triangles = meshes.reduce((count, mesh) => count + mesh.positions.length / 12, 0);
      status.textContent = accepted
        ? `${triangles} triangles · Ready`
        : event.ok
          ? 'Renderer failed'
          : 'Compilation failed · showing previous image';
      errors.hidden = accepted;
      errors.textContent = issues.map((d) => `${d.code}: ${d.message}`).join('\n');
      post({ type: 'compiled', revision, ok: accepted, issues });
      break;
    }
    case 'progress': {
      el<HTMLInputElement>('time').value = String(event.time);
      el('clock').textContent = `${event.time.toFixed(2)} / ${event.duration.toFixed(2)}s`;
      if (event.time >= event.duration) {
        setPlaying(false);
      }
      watchPlayback();
      break;
    }
    case 'fontLoaded':
      el('font-status').textContent = event.ok
        ? 'Font bound as local-font'
        : `Font not changed: ${event.message}`;
      break;
    case 'capture': {
      const owner = worker;
      const generation = workerGeneration;
      const backend = renderer;
      const backendVersion = backendGeneration;
      const requestRevision = event.revision;
      const current = () =>
        owner === worker &&
        generation === workerGeneration &&
        backend === renderer &&
        backendVersion === backendGeneration &&
        requestRevision === revision;
      try {
        if (!backend || !backend.isAvailable() || rendererFailure)
          throw Error('Renderer unavailable');
        const pixels = await backend.capturePixels(event.width, event.height);
        if (current()) send({ type: 'pixels', revision: requestRevision, id: event.id, pixels });
      } catch (error) {
        if (current())
          send({
            type: 'pixels',
            revision: requestRevision,
            id: event.id,
            pixels: new Uint8Array(),
            error: error instanceof Error ? error.message : String(error),
          });
      }
      break;
    }
    case 'exportData':
      post({
        type: 'exportData',
        revision,
        format: event.format,
        token: event.token,
        data: base64(event.bytes),
      });
      break;
    case 'error':
      fail(event.message);
      break;
  }
}
function resize() {
  const size = Math.max(1, Math.floor(el('viewport').getBoundingClientRect().width));
  renderer?.resize(size, size, Math.min(devicePixelRatio || 1, 2));
  if (frame) renderer?.render(previewFrame(frame, geometry, tracer !== null));
}
function watchTraceProgress(backend: WebGPUPathTracerBackend, generation: number) {
  const update = () => {
    if (generation !== backendGeneration) return;
    if (!backend.isAvailable()) {
      el('trace-progress').textContent = 'Ray tracing unavailable';
      fail('Ray tracing device unavailable. Select a renderer to restart.');
      return;
    }
    const progress = backend.getProgress();
    const complete = progress.samples >= progress.targetSamples;
    el('trace-progress').textContent =
      `${complete ? 'Ready' : 'Rendering'} · ${progress.samples} / ${progress.targetSamples} samples`;
    el('trace-progress').dataset.complete = String(complete);
    traceTimer = setTimeout(update, 250);
  };
  update();
}
async function setBackend() {
  const selected = el<HTMLSelectElement>('backend').value;
  if (selected !== selectedTechnology || selected !== 'pathtracer') closeBackendSettings();
  selectedTechnology = selected;
  el<HTMLButtonElement>('backend-settings-toggle').disabled = selected !== 'pathtracer';
  const generation = ++backendGeneration;
  enable(false);
  clearTimeout(traceTimer);
  tracer = null;
  renderer?.dispose();
  renderer = null;
  resetAcceptance();
  if (mixed) {
    // A renderer change requires a fresh capability check and a complete upload.
    mixed = null;
    frame = null;
  }
  const previous = el<HTMLCanvasElement>('scene');
  const canvas = document.createElement('canvas');
  canvas.id = 'scene';
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', '3D model preview');
  previous.replaceWith(canvas);
  installOrbit(
    canvas,
    (dx, dy) => send({ type: 'orbit', revision, dx, dy }),
    (delta) => send({ type: 'zoom', revision, delta }),
  );
  el('trace-progress').textContent = 'Starting…';
  el('trace-progress').dataset.complete = 'false';
  try {
    const backend =
      selected === 'pathtracer'
        ? await createWebGPUPathTracerBackend(canvas, {
            features: ['shadows', 'progressive'],
            previewSamples: Number(el<HTMLSelectElement>('trace-samples').value),
            captureSamples: Number(el<HTMLSelectElement>('trace-samples').value),
            maxSurfaceInteractions: Number(el<HTMLSelectElement>('trace-interactions').value),
            suppressFresnel: el<HTMLInputElement>('trace-suppress-fresnel').checked,
          })
        : selected === 'webgpu'
          ? await createWebGPUBackend(canvas, { materialPreview: true })
          : createWebGL2Backend(canvas, { materialPreview: true });
    if (generation !== backendGeneration) {
      backend.dispose();
      return;
    }
    renderer = backend;
    if (selected === 'pathtracer') tracer = backend as WebGPUPathTracerBackend;
    resize();
    if (geometry) backend.upload(geometry);
    if (frame) backend.render(previewFrame(frame, geometry, tracer !== null));
    if (tracer) watchTraceProgress(tracer, generation);
    // A fresh compile also confirms the newly selected backend can accept this model.
    if (source) post({ type: 'request', action: 'compile' });
  } catch (error) {
    if (generation !== backendGeneration) return;
    renderer?.dispose();
    renderer = null;
    tracer = null;
    clearTimeout(traceTimer);
    fail(
      `${error instanceof Error ? error.message : String(error)} Select an available renderer and compile again.`,
    );
  }
}
window.addEventListener('message', (event: MessageEvent<HostMessage>) => {
  const message = event.data;
  if (!message || typeof message !== 'object') return;
  if (message.type === 'source') {
    closeParameters();
    pendingParameterFocus = null;
    revision = message.revision;
    source = message.source;
    timeoutMs = Math.max(1000, Math.min(60000, message.timeoutMs));
    resolution = message.resolution;
    status.textContent = 'Compiling…';
    errors.hidden = true;
    resetAcceptance();
    enable(false);
    setPlaying(false);
    clearHeartbeat();
    if (worker) send({ type: 'compile', revision, source });
    else
      void startWorker()
        .then((started) => {
          if (started) send({ type: 'compile', revision, source });
        })
        .catch((e) => fail(String(e)));
  } else if (message.type === 'invalidate') {
    const oldRevision = revision;
    send({ type: 'pause', revision: oldRevision });
    revision = message.revision;
    enable(false);
    setPlaying(false);
    clearHeartbeat();
    status.textContent = message.closed
      ? 'Document closed. Open a Modeler document to preview.'
      : 'Source changed · compile to update';
    if (message.closed) {
      closeBackendSettings();
      closeParameters();
      el('fields').replaceChildren();
      el<HTMLButtonElement>('parameters-toggle').disabled = true;
      source = '';
    }
  } else if (message.type === 'params') {
    revision = message.revision;
    resetAcceptance();
    enable(false);
    setPlaying(false);
    clearHeartbeat();
    send({ type: 'params', revision, params: message.params });
  } else if (message.type === 'font') {
    revision = message.revision;
    source = message.source;
    resetAcceptance();
    enable(false);
    setPlaying(false);
    clearHeartbeat();
    el('font-status').textContent = `Loading ${message.name}…`;
    const raw = atob(message.data);
    const bytes = Uint8Array.from(raw, (c) => c.charCodeAt(0)).buffer;
    send({ type: 'font', revision, bytes, source });
  } else if (message.type === 'visibility') {
    if (!message.visible) {
      setPlaying(false);
      clearHeartbeat();
      send({ type: 'pause', revision });
    }
  } else if (message.type === 'action') {
    if (message.revision !== revision) return;
    if (message.action === 'reset') send({ type: 'reset', revision });
    else if (message.action === 'stl' || message.action === 'png') {
      if (!compiled || !message.token) return;
      setPlaying(false);
      clearHeartbeat();
      send({
        type: 'export',
        revision,
        format: message.action,
        token: message.token,
        resolution: message.resolution ?? resolution,
      });
    }
  }
});
function closeBackendSettings(focusTrigger = false) {
  el('trace-controls').hidden = true;
  el('backend-settings-toggle').setAttribute('aria-expanded', 'false');
  if (focusTrigger) el('backend-settings-toggle').focus();
}
el('backend-settings-toggle').addEventListener('click', () => {
  if (el<HTMLButtonElement>('backend-settings-toggle').disabled) return;
  if (!el('trace-controls').hidden) {
    closeBackendSettings(true);
    return;
  }
  closeActions();
  closeParameters();
  el('trace-controls').hidden = false;
  el('backend-settings-toggle').setAttribute('aria-expanded', 'true');
  el('trace-samples').focus({ preventScroll: true });
});
el('backend-settings-close').addEventListener('click', () => closeBackendSettings(true));
function closeParameters(focusTrigger = false) {
  el('parameters').hidden = true;
  el('parameters-toggle').setAttribute('aria-expanded', 'false');
  if (focusTrigger) el('parameters-toggle').focus();
}
el('parameters-toggle').addEventListener('click', () => {
  if (!el('parameters').hidden) {
    closeParameters(true);
    return;
  }
  closeActions();
  closeBackendSettings();
  el('parameters').hidden = false;
  el('parameters-toggle').setAttribute('aria-expanded', 'true');
  (
    el('fields').querySelector<HTMLElement>('input:enabled,select:enabled') ??
    el('parameters-close')
  ).focus({ preventScroll: true });
});
el('parameters-close').addEventListener('click', () => closeParameters(true));
function closePresets(focusTrigger = false) {
  el('presets').hidden = true;
  el('presets-toggle').setAttribute('aria-expanded', 'false');
  if (focusTrigger) el('presets-toggle').focus();
}
function closeActions(focusTrigger = false) {
  closePresets();
  el<HTMLDetailsElement>('actions-menu').open = false;
  if (focusTrigger) el('actions-toggle').focus();
}
for (const action of ['compile', 'reset', 'stl', 'png', 'font'] as const)
  el(action).addEventListener('click', () => {
    post({ type: 'request', action });
    if (action !== 'reset') closeActions(true);
  });
el('presets-toggle').addEventListener('click', () => {
  const button = el<HTMLButtonElement>('presets-toggle');
  if (button.disabled) return;
  const open = el('presets').hidden;
  el('presets').hidden = !open;
  button.setAttribute('aria-expanded', String(open));
});
el('actions-menu').addEventListener('toggle', () => {
  if (!el<HTMLDetailsElement>('actions-menu').open) closePresets();
});
document.addEventListener('click', (event) => {
  if (event.target instanceof Node && !el('actions-menu').contains(event.target)) closeActions();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && el<HTMLDetailsElement>('actions-menu').open) {
    event.preventDefault();
    if (!el('presets').hidden) closePresets(true);
    else closeActions(true);
  } else if (event.key === 'Escape' && !el('trace-controls').hidden) {
    event.preventDefault();
    closeBackendSettings(true);
  } else if (event.key === 'Escape' && !el('parameters').hidden) {
    event.preventDefault();
    closeParameters(true);
  }
});
el('restart').addEventListener('click', () => {
  closeActions(true);
  enable(false);
  el('font-status').textContent = 'Font bindings cleared. Select the font again if needed.';
  void startWorker()
    .then((started) => {
      if (started) post({ type: 'request', action: 'compile' });
    })
    .catch((e) => fail(String(e)));
});
el('play').addEventListener('click', () => {
  setPlaying(!playing);

  send({ type: playing ? 'play' : 'pause', revision });
  watchPlayback();
});
el<HTMLInputElement>('time').addEventListener('input', (e) => {
  setPlaying(false);
  clearHeartbeat();

  send({ type: 'pause', revision });
  send({ type: 'seek', revision, time: Number((e.currentTarget as HTMLInputElement).value) });
});
for (const id of ['backend', 'trace-samples', 'trace-interactions', 'trace-suppress-fresnel'])
  el(id).addEventListener('change', () => void setBackend());
new ResizeObserver(() => {
  try {
    resize();
  } catch (e) {
    fail(String(e));
  }
}).observe(el('viewport'));
window.addEventListener('pagehide', () => {
  backendGeneration++;
  clearTimeout(traceTimer);
  worker?.terminate();
  renderer?.dispose();
  for (const t of timers.values()) clearTimeout(t);
  clearHeartbeat();
});
void Promise.all([startWorker(), setBackend()])
  .then(() => post({ type: 'ready' }))
  .catch((error) => fail(String(error)));

// Font diagnostics are independent of model readiness and grant no host actions.
void document.fonts.load('16px codicon').then(
  (faces) =>
    post({
      type: 'iconStatus',
      loaded: faces.length > 0 && faces.every((face) => face.status === 'loaded'),
    }),
  () => post({ type: 'iconStatus', loaded: false }),
);
