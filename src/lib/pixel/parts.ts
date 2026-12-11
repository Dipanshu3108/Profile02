import { Buffer, random } from './buffer';
import { fade, type Ink } from './palette';

/** Art width of each side scene. Both are drawn in full and cropped from the inner side. */
export const SCENE_W = 128;

/** One side of the world: still layers drawn once, and the few things that move between them. */
export interface Scene {
  /** Workshop only: whether the engineer is at the desk. */
  occupied?: boolean;
  /** Distance, behind everything that moves in the background. */
  back: Buffer;
  /** The foreground, in front of the background movers. */
  front: Buffer;
  /** Movers behind the foreground; `t` is in seconds. */
  behind(target: Buffer, t: number): void;
  /** Movers on top of the foreground. */
  ahead(target: Buffer, t: number): void;
}

/** A leafy clump: dark underside, lit crown, and loose leaves so the edge never looks like a disc. */
export function foliage(b: Buffer, ink: Ink, cx: number, cy: number, rx: number, ry: number, seed: number): void {
  const rnd = random(seed);
  const tones = [ink.leaf0, ink.leaf1, ink.leaf2, ink.leaf3];
  b.ellipse(cx, cy, rx, ry, tones[0]);
  b.ellipse(cx - 1, cy - 1, rx - 2, ry - 2, tones[1]);
  const leaves = Math.round(rx * ry * 0.55);
  for (let i = 0; i < leaves; i++) {
    const angle = rnd() * Math.PI * 2;
    const reach = Math.sqrt(rnd()) * 1.08;
    const x = Math.round(cx + Math.cos(angle) * rx * reach);
    const y = Math.round(cy + Math.sin(angle) * ry * reach);
    // Light falls from the top left.
    const light = -((x - cx) / rx) * 0.45 - ((y - cy) / ry) * 0.8 + (rnd() - 0.5) * 0.55;
    const tone = light > 0.62 ? tones[3] : light > 0.15 ? tones[2] : light > -0.35 ? tones[1] : tones[0];
    b.set(x, y, tone);
    b.set(x + 1, y, tone);
    b.set(x, y + 1, tone);
    if (light > 0.72 && rnd() > 0.55) b.set(x, y, ink.leaf4);
  }
}

/** A tuft of grass with its root at (x, y). */
export function tuft(b: Buffer, ink: Ink, x: number, y: number, seed: number): void {
  const rnd = random(seed);
  for (let i = -3; i <= 3; i++) {
    if (rnd() < 0.25) continue;
    const height = 2 + Math.floor(rnd() * 4) - Math.floor(Math.abs(i) / 2);
    const tone = rnd() > 0.5 ? ink.leaf3 : ink.leaf2;
    b.line(x + i, y, x + i + (i > 0 ? 1 : i < 0 ? -1 : 0), y - height, tone);
  }
}

export function flower(b: Buffer, ink: Ink, x: number, y: number, petal: number, stem = 4): void {
  b.line(x, y, x, y - stem, ink.leaf2);
  b.set(x + 1, y - 2, ink.leaf3);
  const top = y - stem - 1;
  b.set(x - 1, top, petal);
  b.set(x + 1, top, petal);
  b.set(x, top - 1, petal);
  b.set(x, top + 1, petal);
  b.set(x, top, ink.glow);
}

/** A potted plant standing on (x, y), x at the pot's centre. */
export function pot(b: Buffer, ink: Ink, x: number, y: number, seed: number, size = 1): void {
  const half = 2 + size;
  b.object(ink.line, (s) => {
    s.poly([[x - half, y - 4 - size], [x + half, y - 4 - size], [x + half - 1, y], [x - half + 1, y]], ink.roof1);
    s.rect(x - half, y - 5 - size, half * 2 + 1, 2, ink.roof2);
    s.line(x + half - 1, y - 3 - size, x + half - 2, y - 1, ink.roof0);
  });
  foliage(b, ink, x, y - 9 - size * 2, 3 + size * 2, 3 + size, seed);
}

/** A rock mass with a flat grassy top from x0 to x1 at height `top`, falling to `bottom`. */
export function cliff(b: Buffer, ink: Ink, x0: number, x1: number, top: number, bottom: number, seed: number): void {
  const rnd = random(seed);
  const edge: Array<[number, number]> = [[x0, top], [x1, top]];
  for (let y = top + 8; y < bottom; y += 9) edge.push([x1 - Math.floor(rnd() * 6) + ((y - top) % 18 === 8 ? -2 : 1), y]);
  edge.push([x1 - 3, bottom], [x0, bottom]);
  b.object(ink.line, (s) => {
    s.poly(edge, ink.rock1);
    // Facets: lit slabs with a shadow under each.
    const area = (x1 - x0) * (bottom - top);
    for (let i = 0; i < area / 70; i++) {
      const x = x0 + Math.floor(rnd() * (x1 - x0));
      const y = top + 3 + Math.floor(rnd() * (bottom - top - 3));
      const w = 3 + Math.floor(rnd() * 8);
      const h = 2 + Math.floor(rnd() * 4);
      if (!s.get(x, y) || !s.get(x + w, y + h)) continue;
      const deep = (y - top) / Math.max(1, bottom - top);
      s.rect(x, y, w, h, deep > 0.6 ? ink.rock1 : ink.rock2);
      s.rect(x, y, w - 1, 1, deep > 0.6 ? ink.rock2 : ink.rock3);
      s.rect(x + 1, y + h, w, 1, ink.rock0);
      s.rect(x + w, y + 1, 1, h, ink.rock0);
    }
  });
  // Patches of moss.
  for (let i = 0; i < ((x1 - x0) * (bottom - top)) / 420; i++) {
    const x = x0 + 3 + Math.floor(rnd() * (x1 - x0 - 8));
    const y = top + 4 + Math.floor(rnd() * (bottom - top - 6));
    b.rect(x, y, 4 + Math.floor(rnd() * 4), 1, ink.leaf2);
    b.dither(x - 1, y + 1, 5, 2, ink.leaf1);
  }
  // Grass lip with hanging strands.
  for (let x = x0; x <= x1; x++) {
    const drop = 2 + Math.floor(rnd() * 3) + (rnd() > 0.9 ? 4 : 0);
    b.rect(x, top - 1, 1, drop, ink.leaf1);
    b.set(x, top - 2, rnd() > 0.5 ? ink.leaf3 : ink.leaf2);
    b.set(x, top - 1, ink.leaf2);
    b.set(x, top - 1 + drop, ink.leaf0);
  }
}

/** A rolling ridge across the scene; `lean` raises it towards the outer edge. */
export function ridge(b: Buffer, color: number, lit: number, baseY: number, amp: number, seed: number, lean: (x: number) => number): void {
  const rnd = random(seed);
  const phase = rnd() * 6;
  for (let x = 0; x < b.w; x++) {
    const y = Math.round(baseY - lean(x) - Math.sin(x / 17 + phase) * amp - Math.sin(x / 6.5 + phase * 2) * amp * 0.28);
    b.rect(x, y, 1, b.h - y, color);
    b.set(x, y, lit);
    b.set(x, y + 1, lit);
    if (x % 2 === 0) b.set(x, y + 2, lit);
  }
}

/** A distant conifer. */
export function pine(b: Buffer, color: number, x: number, y: number, h: number): void {
  for (let i = 0; i < h; i++) {
    const half = Math.round((i / h) * (h * 0.32) + (i % 3 === 0 ? 1 : 0));
    b.rect(x - half, y - h + i, half * 2 + 1, 1, color);
  }
}

/** A soft round spill of light. */
export function halo(b: Buffer, color: number, x: number, y: number, r: number, strength: number): void {
  for (let step = 3; step >= 1; step--) b.ellipse(x, y, (r * step) / 3, (r * step) / 3, fade(color, strength / 2.2));
}
