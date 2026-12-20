import {
  type FontResource,
  type GeometryBuffers,
  type ModelerView,
  createModeler,
} from '@longknot/modeler';
import { loadFont } from '@longknot/modeler/fonts';
import type { BackendCapabilities, RenderBackend } from '@longknot/modeler/render';
import { analyze } from './analysis.js';
import type { ModelState, RuntimeCommand, RuntimeEvent } from './messages.js';
import { MAX_FONT_BYTES, MAX_SOURCE_BYTES } from './protocol.js';
export class Runtime {
  private view: ModelerView | null = null;
  private source = '';
  private revision = 0;
  private valid = false;
  private supportsParts = false;
  private previousParts: readonly GeometryBuffers[] = [];
  private capabilities: BackendCapabilities | undefined;
  private fonts: Record<string, FontResource> = Object.create(null);
  private nextCapture = 0;
  private captures = new Map<
    number,
    { resolve: (p: Uint8Array) => void; reject: (e: Error) => void }
  >();
  constructor(private readonly emit: (event: RuntimeEvent) => void) {}
  private backend(): RenderBackend {
    const capabilities = this.capabilities;
    const backend: RenderBackend = {
      ...(capabilities ? { getCapabilities: () => capabilities } : {}),
      resize() {},
      isAvailable: () => true,
      dispose() {},
      upload: (buffers) => {
        this.previousParts = [];
        this.emit({ type: 'geometry', revision: this.revision, buffers });
      },
      render: (frame) =>
        this.emit({
          type: 'frame',
          revision: this.revision,
          frame,
        }),
      capturePixels: (width, height) =>
        new Promise<Uint8Array>((resolve, reject) => {
          const id = ++this.nextCapture;
          this.captures.set(id, { resolve, reject });
          this.emit({ type: 'capture', revision: this.revision, id, width, height });
        }),
    };
    if (this.supportsParts) {
      backend.uploadParts = (parts) => {
        // Structured cloning would give unchanged meshes new identities on every seek.
        const changes = parts.map((part, i) => (part === this.previousParts[i] ? null : part));
        this.emit({ type: 'parts', revision: this.revision, parts: changes });
        this.previousParts = parts;
      };
    }
    return backend;
  }
  private state(): ModelState {
    const view = this.view;
    if (!view) throw Error('Compile a model first.');
    const a = analyze(this.source, view.getParamValues());
    return {
      params: view.getParams(),
      presets: view.getPresets(),
      values: view.getParamValues(),
      duration: a.duration,
    };
  }
  private compile(source: string, reset: boolean) {
    this.valid = false;
    this.previousParts = [];
    if (new TextEncoder().encode(source).length > MAX_SOURCE_BYTES)
      throw Error('Source exceeds the 1MiB limit.');
    this.source = source;
    if (reset || !this.view) {
      this.view?.dispose();
      this.view = createModeler({ backend: this.backend(), fonts: this.fonts });
      this.view.onProgress((time, duration) =>
        this.emit({ type: 'progress', revision: this.revision, time, duration }),
      );
    }
    const result = this.view.compile(source);
    this.valid = result.ok;
    const issues = result.ok
      ? []
      : result.diagnostics.map((d) => {
          const issue = analyze(source).issues.find((i) => i.code === d.code);
          return issue ?? { ...d, start: 0, end: 0 };
        });
    this.emit({
      type: 'compiled',
      revision: this.revision,
      ok: result.ok,
      issues,
      ...(result.ok ? { state: this.state() } : {}),
    });
  }
  async handle(command: RuntimeCommand): Promise<void> {
    if (
      command.type !== 'compile' &&
      command.type !== 'font' &&
      command.type !== 'params' &&
      command.revision !== this.revision
    )
      return;
    try {
      switch (command.type) {
        case 'compile':
          this.capabilities = command.capabilities;
          this.supportsParts = command.supportsParts === true;
          this.revision = command.revision;
          this.cancelCaptures();
          this.compile(command.source, true);
          break;
        case 'font': {
          this.revision = command.revision;
          this.cancelCaptures();
          this.view?.pause();
          const reset = command.source !== this.source;
          if (command.bytes.byteLength > MAX_FONT_BYTES) throw Error('Font exceeds16MiB.');
          const result = loadFont(command.bytes);
          if (!result.ok) {
            this.emit({
              type: 'fontLoaded',
              revision: this.revision,
              ok: false,
              message: result.diagnostics[0]?.message ?? 'Invalid font',
            });
            this.compile(command.source, reset);
            break;
          }
          this.fonts['local-font'] = result.font;
          this.emit({
            type: 'fontLoaded',
            revision: this.revision,
            ok: true,
            message: 'Bound local-font',
          });
          this.compile(command.source, reset);
          break;
        }
        case 'params':
          this.revision = command.revision;
          this.cancelCaptures();
          this.view?.pause();
          this.view?.setParams(command.params);
          this.compile(this.source, false);
          break;
        case 'orbit':
          this.view?.orbit(command.dx, command.dy);
          break;
        case 'zoom':
          this.view?.zoom(command.delta);
          break;
        case 'reset':
          this.view?.resetCamera();
          break;
        case 'play':
          this.view?.play();
          break;
        case 'pause':
          this.view?.pause();
          break;
        case 'seek':
          this.view?.seek(command.time);
          break;
        case 'pixels': {
          const pending = this.captures.get(command.id);
          this.captures.delete(command.id);
          if (command.error) pending?.reject(Error(command.error));
          else pending?.resolve(command.pixels);
          break;
        }
        case 'export': {
          if (!this.valid || !this.view)
            throw Error('Compile the latest source successfully before exporting.');
          if (
            !Number.isInteger(command.resolution) ||
            command.resolution < 64 ||
            command.resolution > 2048
          )
            throw Error('Invalid PNG resolution');
          this.view.pause();
          const bytes =
            command.format === 'stl'
              ? this.view.exportSTL()
              : new Uint8Array(
                  await (
                    await this.view.exportPNG(command.resolution, command.resolution)
                  ).arrayBuffer(),
                );
          if (command.revision === this.revision)
            this.emit({
              type: 'exportData',
              revision: this.revision,
              format: command.format,
              token: command.token,
              bytes,
            });
          break;
        }
      }
    } catch (error) {
      this.emit({
        type: 'error',
        revision: command.revision,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }
  private cancelCaptures() {
    for (const p of this.captures.values()) p.reject(Error('Model changed during capture'));
    this.captures.clear();
  }
  dispose() {
    this.cancelCaptures();
    this.view?.dispose();
    this.view = null;
    this.previousParts = [];
    this.fonts = Object.create(null);
  }
}
