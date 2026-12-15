import { useEffect, useRef, useState } from 'react';
import type { Theme } from '../lib/theme';
import { createScenery, type Side } from '../lib/pixel/compose';
import { SCENE_W } from '../lib/pixel/parts';

/** The page column (--max in tokens.css) and the least margin beside the text worth drawing in. */
const COLUMN = 1240;
const MIN_ROOM = 140;
/** Pixel art ticks slowly on purpose, which also keeps it cheap. */
const FRAME_MS = 1000 / 12;
/** The walk follows the scroll, so it is drawn more often. */
const WALK_FRAME_MS = 1000 / 30;
/** The moment shown when motion is reduced. */
const STILL_AT = 2.2;

interface Size {
  /** Art pixels. */
  width: number;
  height: number;
  /** CSS pixels per art pixel, snapped to whole device pixels so every art pixel is the same size. */
  zoom: number;
  /** How far the walk on the left descends, in art pixels. */
  climb: number;
  /** No real margin: the art sits faintly behind the text instead of beside it. */
  faint: boolean;
}

/** Where the scenery appears and the walk begins. */
const startScroll = () => window.innerHeight * 0.45;
const endScroll = () => Math.max(startScroll() + 1, document.documentElement.scrollHeight - window.innerHeight);

function measure(): Size | null {
  const view = document.documentElement.clientWidth;
  const gutter = Math.min(56, Math.max(16, view * 0.04));
  const margin = Math.max(0, view - COLUMN) / 2 + gutter;
  // Narrow screens have no margin, so the art goes behind the text, dimmed.
  const faint = margin < MIN_ROOM;
  const room = faint ? Math.max(120, view * 0.4) : margin;
  const dpr = window.devicePixelRatio || 1;
  const zoom = Math.max(1, Math.round((room >= 290 ? 3 : 2) * dpr)) / dpr;
  const walk = ((endScroll() - startScroll()) * 0.3) / zoom;
  return {
    width: Math.min(SCENE_W, Math.floor((room - 4) / zoom)),
    height: Math.ceil(window.innerHeight / zoom),
    zoom,
    climb: Math.max(300, Math.min(1400, Math.round(walk / 100) * 100)),
    faint,
  };
}

/**
 * Pixel art in the two empty margins of Classic view: one world, at night in the dark theme and by
 * day in the light one. It stays out of the hero, whose graph preview already fills that space, and
 * sits faintly behind the text on screens without margins. Purely decorative.
 */
export default function PixelScenery({ theme, reducedMotion }: { theme: Theme; reducedMotion: boolean }) {
  const [size, setSize] = useState<Size | null>(measure);
  const [shown, setShown] = useState(false);
  const leftRef = useRef<HTMLCanvasElement>(null);
  const rightRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const onResize = () => {
      const next = measure();
      setSize((current) =>
        current && next && current.width === next.width && current.height === next.height && current.zoom === next.zoom && current.climb === next.climb && current.faint === next.faint
          ? current
          : next);
    };
    const onScroll = () => setShown(window.scrollY > startScroll());
    onScroll();
    // The page grows as fonts and sections arrive, which lengthens the walk.
    const grown = new ResizeObserver(onResize);
    grown.observe(document.body);
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      grown.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!size) return;
    let pointer: { x: number; y: number } | undefined;
    // With motion reduced there is no walk: the engineer is already at the desk.
    const progress = () => reducedMotion ? 1 : (window.scrollY - startScroll()) / (endScroll() - startScroll());

    const painter = (side: Side, canvas: HTMLCanvasElement | null) => {
      const context = canvas?.getContext('2d');
      if (!context) return () => {};
      const render = createScenery(side, size.width, size.height, theme === 'light', size.climb);
      const image = context.createImageData(size.width, size.height);
      const pixels = new Uint32Array(image.data.buffer);
      return (t: number) => {
        pixels.set(render(t, progress(), pointer).data);
        context.putImageData(image, 0, 0);
      };
    };
    const walk = painter('left', leftRef.current);
    const rest = painter('right', rightRef.current);

    // Drawn at once, so a theme switch's reveal circle already finds the other time of day.
    const now = reducedMotion ? STILL_AT : performance.now() / 1000;
    walk(now);
    rest(now);
    if (reducedMotion || !shown) return;

    const onMove = (event: PointerEvent) => {
      pointer = { x: event.clientX / size.zoom, y: event.clientY / size.zoom };
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    let frame = 0;
    let walked = 0;
    let rested = 0;
    const tick = (ms: number) => {
      frame = requestAnimationFrame(tick);
      if (ms - walked >= WALK_FRAME_MS - 2) {
        walked = ms;
        walk(ms / 1000);
      }
      if (ms - rested >= FRAME_MS) {
        rested = ms;
        rest(ms / 1000);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
    };
  }, [size, theme, reducedMotion, shown]);

  if (!size) return null;
  const style = { width: size.width * size.zoom, height: size.height * size.zoom };
  return (
    <div className={`scenery${shown ? ' is-shown' : ''}${size.faint ? ' is-faint' : ''}`} aria-hidden="true">
      <canvas ref={leftRef} className="scenery__side scenery__side--left" width={size.width} height={size.height} style={style} />
      <canvas ref={rightRef} className="scenery__side scenery__side--right" width={size.width} height={size.height} style={style} />
    </div>
  );
}
