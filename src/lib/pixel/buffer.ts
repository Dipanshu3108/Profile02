/**
 * A tiny pixel-art rasteriser: one Uint32 per art pixel (0 = empty), no antialiasing. It has no
 * DOM dependency, so the scenes can also be rendered offline.
 */

/** A colour as ImageData stores it on little-endian machines: 0xAABBGGRR. */
export type Color = number;

export function hex(value: string, alpha = 255): Color {
  const n = parseInt(value.slice(1), 16);
  return ((alpha << 24) | ((n & 0xff) << 16) | (n & 0xff00) | (n >> 16)) >>> 0;
}

/** Deterministic noise, so a scene looks the same on every visit and every redraw. */
export function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Buffer {
  readonly data: Uint32Array;

  constructor(readonly w: number, readonly h: number) {
    this.data = new Uint32Array(w * h);
  }

  clear(): void {
    this.data.fill(0);
  }

  get(x: number, y: number): Color {
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? 0 : this.data[y * this.w + x];
  }

  /** Sets a pixel; a translucent colour is blended over what is there. */
  set(x: number, y: number, color: Color): void {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    const alpha = color >>> 24;
    if (alpha === 255) {
      this.data[i] = color;
      return;
    }
    const under = this.data[i];
    const underAlpha = under >>> 24;
    const a = alpha / 255;
    const outAlpha = a + (underAlpha / 255) * (1 - a);
    if (outAlpha === 0) return;
    const mix = (shift: number) =>
      Math.round((((color >>> shift) & 0xff) * a + ((under >>> shift) & 0xff) * (underAlpha / 255) * (1 - a)) / outAlpha);
    this.data[i] = ((Math.round(outAlpha * 255) << 24) | (mix(16) << 16) | (mix(8) << 8) | mix(0)) >>> 0;
  }

  rect(x: number, y: number, w: number, h: number, color: Color): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.set(x + i, y + j, color);
  }

  /** A checkerboard fill, the classic way to step between two shades. */
  dither(x: number, y: number, w: number, h: number, color: Color): void {
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) if (((x + i + y + j) & 1) === 0) this.set(x + i, y + j, color);
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, color: Color): void {
    const steps = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= steps; i++) this.set(x0 + ((x1 - x0) * i) / steps, y0 + ((y1 - y0) * i) / steps, color);
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, color: Color): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / (rx + 0.35);
        const dy = (y - cy) / (ry + 0.35);
        if (dx * dx + dy * dy <= 1) this.set(x, y, color);
      }
    }
  }

  /** Fills a polygon given as [x, y] pairs. */
  poly(points: ReadonlyArray<readonly [number, number]>, color: Color): void {
    const ys = points.map((p) => p[1]);
    for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++) {
      const xs: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i];
        const [bx, by] = points[(i + 1) % points.length];
        if ((ay <= y && by > y) || (by <= y && ay > y)) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.round(xs[i]); x <= Math.round(xs[i + 1]); x++) this.set(x, y, color);
      }
    }
  }

  /** Copies the other buffer's pixels on top of this one. */
  blit(source: Buffer, dx = 0, dy = 0): void {
    for (let y = 0; y < source.h; y++) {
      for (let x = 0; x < source.w; x++) {
        const color = source.data[y * source.w + x];
        if (color) this.set(x + dx, y + dy, color);
      }
    }
  }

  /**
   * Draws a shape on its own sheet, rims it with a one pixel outline and lays it on this buffer,
   * so every object stays crisp against whatever is behind it.
   */
  object(outline: Color, draw: (sheet: Buffer) => void): void {
    const sheet = new Buffer(this.w, this.h);
    draw(sheet);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (sheet.get(x, y)) continue;
        if (sheet.get(x - 1, y) || sheet.get(x + 1, y) || sheet.get(x, y - 1) || sheet.get(x, y + 1)) this.set(x, y, outline);
      }
    }
    this.blit(sheet);
  }
}
