import type { Params } from '@longknot/modeler';
import type { Issue } from './messages.js';
export const MAX_SOURCE_BYTES = 1024 * 1024;
export const MAX_EXPORT_BYTES = 32 * 1024 * 1024;
export const MAX_FONT_BYTES = 16 * 1024 * 1024;
export interface ExportTicket {
  uri: string;
  version: number;
  revision: number;
  format: 'stl' | 'png';
  token: string;
}
export class Binding {
  uri: string | null = null;
  version = 0;
  revision = 0;
  valid = false;
  update(uri: string, version: number) {
    this.uri = uri;
    this.version = version;
    this.revision++;
    this.valid = false;
  }
  clear() {
    this.uri = null;
    this.version = 0;
    this.revision++;
    this.valid = false;
  }
  accept(revision: number) {
    if (this.uri !== null && this.revision === revision) this.valid = true;
  }
  reject() {
    this.valid = false;
  }
  ticket(format: 'stl' | 'png'): ExportTicket | null {
    return this.uri && this.valid
      ? {
          uri: this.uri,
          version: this.version,
          revision: this.revision,
          format,
          token: crypto.randomUUID(),
        }
      : null;
  }
  matches(t: ExportTicket) {
    return (
      this.valid && this.uri === t.uri && this.version === t.version && this.revision === t.revision
    );
  }
}
function record(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}
function revision(v: unknown): v is number {
  return Number.isSafeInteger(v) && Number(v) >= 0;
}
function base64(v: unknown): v is string {
  return (
    typeof v === 'string' &&
    v.length > 0 &&
    v.length <= Math.ceil(MAX_EXPORT_BYTES / 3) * 4 &&
    v.length % 4 === 0 &&
    /^[A-Za-z0-9+/]*={0,2}$/.test(v)
  );
}
export type WebviewMessage =
  | { type: 'params'; revision: number; params: Params }
  | { type: 'ready' }
  | { type: 'iconStatus'; loaded: boolean }
  | { type: 'request'; action: 'compile' | 'reset' | 'stl' | 'png' | 'font' }
  | { type: 'compiled'; revision: number; ok: boolean; issues: Issue[] }
  | { type: 'runtimeError'; revision: number; message: string }
  | { type: 'exportData'; revision: number; format: 'stl' | 'png'; token: string; data: string };
export function parseWebviewMessage(v: unknown): WebviewMessage | null {
  if (!record(v)) return null;
  const keys = Object.keys(v);
  if (
    v.type === 'params' &&
    revision(v.revision) &&
    record(v.params) &&
    Object.keys(v.params).length <= 256 &&
    Object.entries(v.params).every(
      ([key, value]) =>
        key.length < 200 &&
        (typeof value === 'boolean' ||
          (typeof value === 'number' && Number.isFinite(value)) ||
          (typeof value === 'string' && value.length < 1000)),
    )
  )
    return v as WebviewMessage;
  if (v.type === 'iconStatus' && keys.length === 2 && typeof v.loaded === 'boolean')
    return { type: 'iconStatus', loaded: v.loaded };
  if (v.type === 'ready' && keys.length === 1) return { type: 'ready' };
  if (
    v.type === 'request' &&
    keys.length === 2 &&
    ['compile', 'reset', 'stl', 'png', 'font'].includes(String(v.action))
  )
    return v as WebviewMessage;
  if (
    v.type === 'compiled' &&
    revision(v.revision) &&
    typeof v.ok === 'boolean' &&
    Array.isArray(v.issues) &&
    v.issues.length <= 100 &&
    v.issues.every(
      (i) =>
        record(i) &&
        typeof i.code === 'string' &&
        i.code.length < 100 &&
        typeof i.message === 'string' &&
        i.message.length < 10000 &&
        revision(i.start) &&
        revision(i.end) &&
        i.end >= i.start,
    )
  )
    return v as WebviewMessage;
  if (
    v.type === 'runtimeError' &&
    revision(v.revision) &&
    typeof v.message === 'string' &&
    v.message.length < 10000
  )
    return v as WebviewMessage;
  if (
    v.type === 'exportData' &&
    revision(v.revision) &&
    ['stl', 'png'].includes(String(v.format)) &&
    typeof v.token === 'string' &&
    v.token.length <= 100 &&
    base64(v.data)
  )
    return v as WebviewMessage;
  return null;
}
export function validateExport(format: 'stl' | 'png', bytes: Uint8Array): boolean {
  if (bytes.length > MAX_EXPORT_BYTES) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (format === 'stl')
    return bytes.length >= 84 && 84 + 50 * view.getUint32(80, true) === bytes.length;
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (
    bytes.length < 45 ||
    !signature.every((v, i) => bytes[i] === v) ||
    view.getUint32(8) !== 13 ||
    view.getUint32(12) !== 0x49484452
  )
    return false;
  const w = view.getUint32(16);
  const h = view.getUint32(20);
  return w === h && w >= 64 && w <= 2048 && view.getUint32(bytes.length - 8) === 0x49454e44;
}
