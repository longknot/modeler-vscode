import type { GeometryBuffers, ParamMetadata, Params } from '@longknot/modeler';
import type { BackendCapabilities, RenderFrame } from '@longknot/modeler/render';
export interface Issue {
  code: string;
  message: string;
  start: number;
  end: number;
}
export interface ModelState {
  params: readonly ParamMetadata[];
  presets: Readonly<Record<string, Params>>;
  values: Params;
  duration: number;
}
export type RuntimeCommand =
  | {
      type: 'compile';
      revision: number;
      source: string;
      capabilities?: BackendCapabilities;
      supportsParts?: boolean;
    }
  | { type: 'font'; revision: number; bytes: ArrayBuffer; source: string }
  | { type: 'params'; revision: number; params: Params }
  | { type: 'orbit'; revision: number; dx: number; dy: number }
  | { type: 'zoom'; revision: number; delta: number }
  | { type: 'seek'; revision: number; time: number }
  | { type: 'play' | 'pause' | 'reset'; revision: number }
  | { type: 'export'; revision: number; format: 'stl' | 'png'; token: string; resolution: number }
  | { type: 'pixels'; revision: number; id: number; pixels: Uint8Array; error?: string };
export type RuntimeEvent =
  // A null slot reuses the same immutable buffer from the preceding upload.
  | { type: 'parts'; revision: number; parts: readonly (GeometryBuffers | null)[] }
  | { type: 'geometry'; revision: number; buffers: GeometryBuffers }
  | { type: 'frame'; revision: number; frame: RenderFrame }
  | { type: 'compiled'; revision: number; ok: boolean; issues: Issue[]; state?: ModelState }
  | { type: 'progress'; revision: number; time: number; duration: number }
  | { type: 'fontLoaded'; revision: number; ok: boolean; message: string }
  | {
      type: 'exportData';
      revision: number;
      format: 'stl' | 'png';
      token: string;
      bytes: Uint8Array;
    }
  | { type: 'capture'; revision: number; id: number; width: number; height: number }
  | { type: 'error'; revision: number; message: string };
export type HostMessage =
  | {
      type: 'source';
      revision: number;
      source: string;
      name: string;
      timeoutMs: number;
      resolution: number;
    }
  | { type: 'params'; revision: number; params: Params }
  | { type: 'invalidate'; revision: number; closed: boolean }
  | { type: 'font'; revision: number; data: string; name: string; source: string }
  | {
      type: 'action';
      action: 'compile' | 'reset' | 'stl' | 'png';
      revision: number;
      token?: string;
      resolution?: number;
    }
  | { type: 'visibility'; visible: boolean };
