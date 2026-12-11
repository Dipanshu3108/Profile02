import { Buffer } from './buffer';
import { createJourney, type Pointer } from './journey';
import { observatory } from './observatory';
import { inks } from './palette';
import { SCENE_W } from './parts';

export type Side = 'left' | 'right';

/** 4x4 Bayer thresholds, for a dithered edge in place of a smooth gradient. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Thins the picture's far side into the page, then breaks the inner edge up with dithering. */
function crop(full: Buffer, out: Buffer, side: Side): Buffer {
  const { w: width, h: height } = out;
  const feather = Math.min(12, Math.round(width * 0.15));
  out.clear();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const color = full.data[y * SCENE_W + x];
      if (!color) continue;
      // Distance from the inner edge decides how many pixels of the dither pattern survive.
      const room = (width - 1 - x) / feather;
      if (room < 1 && (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16 > room) continue;
      out.data[y * width + (side === 'left' ? x : width - 1 - x)] = color;
    }
  }
  return out;
}

/** Thins the distance into the page towards the inner edge, in a few flat steps. */
function haze(back: Buffer, width: number): void {
  for (let x = 0; x < back.w; x++) {
    const room = Math.max(0, Math.min(1, (width - x) / (width * 0.6)));
    const keep = Math.ceil(room * 8) / 8;
    for (let i = x; i < back.data.length; i += back.w) {
      const color = back.data[i];
      back.data[i] = ((color & 0x00ffffff) | (Math.round((color >>> 24) * keep) << 24)) >>> 0;
    }
  }
}

/**
 * A renderer for one side, `width` art pixels wide (cropped from the inner edge when narrower than
 * the scene). The left side is the walk down to the workshop, `climb` art pixels long; `progress`
 * and `pointer` only matter there. The returned function gives the finished picture at time `t`.
 */
export function createScenery(side: Side, width: number, height: number, day: boolean, climb: number) {
  const out = new Buffer(width, height);
  if (side === 'left') {
    const journey = createJourney(width, height, day, climb);
    return (t: number, progress: number, pointer?: Pointer) => crop(journey(t, progress, pointer), out, side);
  }

  const scene = observatory(height, inks(day), day);
  const full = new Buffer(SCENE_W, height);
  haze(scene.back, width);
  return (t: number) => {
    full.clear();
    full.blit(scene.back);
    scene.behind(full, t);
    full.blit(scene.front);
    scene.ahead(full, t);
    return crop(full, out, side);
  };
}
