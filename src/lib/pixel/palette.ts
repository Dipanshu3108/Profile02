import { hex, type Color } from './buffer';

/**
 * One world at two times of day. Every colour is [night, day]: night sits on the navy ground with
 * mint and amber light, day on warm sand in muted sage, terracotta and cream (the site's themes).
 */
const COLORS = {
  line: ['#060914', '#5a4936'],

  // Distance, three steps back from the viewer.
  far: ['#0d1426', '#d9d8c4'],
  farLit: ['#121b30', '#e3e0cc'],
  mid: ['#111b30', '#bdc6a6'],
  midLit: ['#18253d', '#cbd2b1'],
  window: ['#f2c777', '#a9b393'],
  windowCool: ['#7fe3c0', '#a9b393'],
  mast: ['#4b5a78', '#f6efdf'],
  mastShade: ['#323e5a', '#cfc3aa'],

  // Rock and soil, dark to light.
  rock0: ['#0f1526', '#8a7257'],
  rock1: ['#172036', '#a48a6a'],
  rock2: ['#222e49', '#bda380'],
  rock3: ['#32415f', '#d4bd97'],

  // Foliage, dark to light.
  leaf0: ['#0d2a2e', '#4f7350'],
  leaf1: ['#124038', '#668c5c'],
  leaf2: ['#1b5c48', '#85a76a'],
  leaf3: ['#2f8762', '#a9c27c'],
  leaf4: ['#6fd3a2', '#cfdc9a'],

  // Wood.
  wood0: ['#1c1620', '#6d4c35'],
  wood1: ['#3b2b33', '#8c6444'],
  wood2: ['#5d434a', '#ac805a'],
  wood3: ['#83626a', '#c99d73'],

  roof0: ['#17334a', '#9c4f39'],
  roof1: ['#214a64', '#bb6747'],
  roof2: ['#2f6a84', '#d4865f'],

  wall: ['#2a2c44', '#ecdcbb'],
  wallShade: ['#1e2036', '#d6c19b'],
  room: ['#664440', '#f6e7c4'],
  roomShade: ['#4a3138', '#e5d0a4'],
  glow: ['#ffd58a', '#fff3d2'],
  glowSoft: ['#b98750', '#f3dca8'],

  panel0: ['#101c38', '#3f5a74'],
  panel1: ['#1d3460', '#587a97'],
  panelShine: ['#4d78b8', '#a9c6d6'],

  metal0: ['#1d2740', '#7d776b'],
  metal1: ['#2f3d5c', '#a59e8e'],
  metal2: ['#4a5c80', '#cbc3b0'],
  metal3: ['#7b90b5', '#f2ecdd'],

  glass0: ['#12414a', '#a9c9bd'],
  glass1: ['#1b6360', '#c4ddd0'],
  glass2: ['#3fa38b', '#e2efe3'],
  glassShine: ['#b8ffe0', '#ffffff'],

  water0: ['#0d2c4a', '#5f8e99'],
  water1: ['#15486a', '#7ca9ae'],
  water2: ['#2a7391', '#9fc4c2'],
  foam: ['#a8ecec', '#f4faf2'],

  screen: ['#0b1f2c', '#2f4a48'],
  mint: ['#8bf5c8', '#7fd0a8'],
  blue: ['#6ea8ff', '#8fb2de'],
  violet: ['#b79cff', '#a990d0'],
  amber: ['#f5c26b', '#e0a13f'],
  coral: ['#ff9d7a', '#cf6a4c'],
  pink: ['#f0a6ff', '#d98ca4'],
  white: ['#eef1f6', '#fffaf0'],

  skin: ['#a87868', '#d9a27c'],
  hair: ['#171320', '#43302a'],
  shirt: ['#3a5f8f', '#4f7d68'],
  shirtShade: ['#2a466e', '#3b6252'],

  cat: ['#c98d62', '#d99052'],
  catShade: ['#8f6148', '#b06c38'],
  pup: ['#d8c3a5', '#f1e2c0'],
  pupShade: ['#80553f', '#95623f'],

  // The sky.
  cloud: ['#161f36', '#fffaf0'],
  cloudShade: ['#10182b', '#ebe2cf'],
  star: ['#eef1f6', '#e9d9b6'],
  orb: ['#e8ecf5', '#f6d385'],
  orbShade: ['#b9c1d6', '#eabb62'],
  bird: ['#8794b0', '#7a6a55'],
} as const satisfies Record<string, readonly [string, string]>;

export type Ink = Record<keyof typeof COLORS, Color>;

export function inks(day: boolean): Ink {
  return Object.fromEntries(Object.entries(COLORS).map(([name, pair]) => [name, hex(pair[day ? 1 : 0])])) as Ink;
}

/** A translucent copy of an ink, for light spill, mist and halos. */
export function fade(color: Color, alpha: number): Color {
  return ((color & 0x00ffffff) | (Math.round(alpha * 255) << 24)) >>> 0;
}
