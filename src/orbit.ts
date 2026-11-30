/** Match the webapp's default orbit controls with invertY enabled. */
export function installOrbit(
  canvas: HTMLCanvasElement,
  orbit: (dx: number, dy: number) => void,
  zoom: (delta: number) => void,
) {
  let last: { x: number; y: number; pointer: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || last) return;
    last = { x: e.clientX, y: e.clientY, pointer: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  });
  const release = (e: PointerEvent) => {
    if (last?.pointer === e.pointerId) last = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('lostpointercapture', release);
  canvas.addEventListener('pointermove', (e) => {
    if (!last || last.pointer !== e.pointerId) return;
    const dx = (e.clientX - last.x) / Math.max(1, canvas.clientWidth);
    const dy = -(e.clientY - last.y) / Math.max(1, canvas.clientHeight);
    last = { x: e.clientX, y: e.clientY, pointer: e.pointerId };
    orbit(dx, dy);
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(e.deltaY * 0.002);
    },
    { passive: false },
  );
}
