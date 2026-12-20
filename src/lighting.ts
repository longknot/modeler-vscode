import type { GeometryBuffers } from '@longknot/modeler';
import type { RenderFrame } from '@longknot/modeler/render';
const LIGHTS = [
  { position: [3, 4, 5] as const, color: [0.9, 0.9, 0.9] as const },
  { position: [-3, -2, 2] as const, color: [0.5, 0.6, 0.9] as const },
];
export function previewFrame(
  frame: RenderFrame,
  geometry: GeometryBuffers | null,
  tracing: boolean,
): RenderFrame {
  if (frame.lights?.length) return frame;
  if (!tracing) return { ...frame, lights: LIGHTS };
  if (geometry?.materialIds?.some((id) => id !== 0xffffffff))
    return {
      ...frame,
      lights: [
        { position: [2, 3, 2], color: [50, 50, 50] },
        { position: [-2.5, -1, 1.5], color: [30, 18, 15] },
        { position: [0, -2, -2.5], color: [12, 15, 27] },
      ],
    };
  const low = [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY];
  const high = [Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY, Number.NEGATIVE_INFINITY];
  const positions = geometry?.positions ?? [];
  for (let i = 0; i < positions.length; i += 4)
    for (let a = 0; a < 3; a++) {
      const v = positions[i + a] ?? 0;
      low[a] = Math.min(low[a] ?? v, v);
      high[a] = Math.max(high[a] ?? v, v);
    }
  const center = low.map((v, a) => (Number.isFinite(v) ? (v + (high[a] ?? v)) / 2 : 0));
  return {
    ...frame,
    lights: LIGHTS.map((light) => {
      const distanceSquared = light.position.reduce(
        (sum, v, a) => sum + (v - (center[a] ?? 0)) ** 2,
        0,
      );
      const gain = Math.min(Math.PI * distanceSquared, 1e6 / Math.max(1, ...light.color));
      return { ...light, color: light.color.map((v) => v * gain) as [number, number, number] };
    }),
  };
}
