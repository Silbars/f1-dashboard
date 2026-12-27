import { useEffect, useRef } from 'react';

/** Draws on every animation frame, in CSS pixels. `draw` may change on any render without restarting the loop. */
export function useCanvas(draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  latest.current = draw;
  useEffect(() => {
    const canvas = ref.current!;
    const c = canvas.getContext('2d')!;
    let raf = 0;
    const frame = () => {
      const dpr = window.devicePixelRatio || 1;
      const { width, height } = canvas; // the backing store, sized by resize()
      if (width > 0 && height > 0) {
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, width, height);
        latest.current(c, width / dpr, height / dpr);
      }
      raf = requestAnimationFrame(frame);
    };
    // Resizing wipes the canvas after this frame was drawn, so draw it again or it blinks.
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      cancelAnimationFrame(raf);
      frame();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);
  return ref;
}
