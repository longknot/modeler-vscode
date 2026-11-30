/** UI window for unbounded parameters; explicit engine bounds take precedence. */
export function parameterRange(
  type: 'int' | 'float',
  current: number,
  min: number | null = null,
  max: number | null = null,
): { min: number; max: number; step: string } {
  const finite = (value: number) => Math.min(Number.MAX_VALUE, Math.max(-Number.MAX_VALUE, value));
  const distance = Math.max(1, Math.abs(current));
  const low = min ?? Math.min(0, finite(current - distance));
  const high = max ?? Math.max(1, finite(current + distance));
  return {
    min: type === 'int' ? Math.ceil(low) : low,
    max: type === 'int' ? Math.floor(high) : high,
    step: type === 'int' ? '1' : 'any',
  };
}
