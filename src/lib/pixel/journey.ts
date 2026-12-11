import { Buffer, random } from './buffer';
import { fade, inks, type Ink } from './palette';
import { flower, foliage, halo, SCENE_W, tuft } from './parts';
import { critters, sky } from './sky';
import { stamp, walkers, type HeroPose, type PetPose } from './sprites';
import { workshop } from './workshop';

type Kind = 'ledge' | 'bridge' | 'stone' | 'wood' | 'ladder' | 'stones' | 'caps' | 'floor';

interface Leg {
  kind: Kind;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** Distance along the whole path where this leg starts, and its length. */
  from: number;
  length: number;
}

interface Spot {
  x: number;
  y: number;
  kind: Kind;
  /** -1 or 1. */
  facing: number;
  /** How far into a hop, 0 to 1 (0 when not hopping). */
  air: number;
}

/** Surface the house floor sits on, in the workshop's own height-above-bottom. */
const FLOOR = 59;
const SEAT_X = 40;
const STEP = 5;
/** The walker's resting place on screen, as a share of the height. */
const ANCHOR = 0.6;
/** A run, in art pixels a second; faster than this the walkers are only a blur. */
const TOP_SPEED = 150;

const hopCount = (kind: Kind, x0: number, x1: number) => Math.max(2, Math.round(Math.abs(x1 - x0) / (kind === 'caps' ? 19 : 22)));

/** Lays the route out: ledges at alternating sides, joined by a different way down each time. */
export function route(width: number, height: number, climb: number): Leg[] {
  const left = 13;
  const right = Math.max(left + 36, Math.min(width - 16, 96));
  const home = climb + height - FLOOR;
  const legs: Leg[] = [];
  let x = left;
  let y = Math.round(height * ANCHOR);
  let total = 0;
  const to = (kind: Kind, nx: number, ny: number) => {
    const length = kind === 'ladder' ? Math.abs(ny - y) * 1.1 : Math.hypot(nx - x, ny - y);
    if (length < 1) return;
    legs.push({ kind, x0: x, y0: y, x1: nx, y1: ny, from: total, length });
    total += length;
    x = nx;
    y = ny;
  };
  const across = () => (x < (left + right) / 2 ? right : left);
  const inward = () => (x < (left + right) / 2 ? 1 : -1);

  const ways: Kind[] = ['stone', 'bridge', 'wood', 'stones', 'ladder', 'caps'];
  to('ledge', x + 10, y);
  for (let i = 0; y < home - 190; i++) {
    const way = ways[i % ways.length];
    if (way === 'bridge') {
      to('bridge', across(), y);
      to('ledge', x + inward() * -6, y);
      to('ladder', x, y + 42);
    } else if (way === 'ladder') {
      to('ladder', x, y + 58);
    } else {
      const far = across();
      // Never so shallow that one level crowds the next.
      const drop = Math.max(50, Math.round((Math.abs(far - x) * (way === 'wood' ? 0.85 : way === 'stone' ? 0.7 : 0.55)) / STEP) * STEP);
      to(way, far, y + drop);
    }
    to('ledge', Math.max(left - 3, Math.min(right + 3, x + inward() * 9)), y);
  }
  // The last way down: stairs to the long ladder beside the house, then along the floor to the desk.
  const ladder = Math.min(86, width - 14);
  // Whole steps, so the feet meet every tread; too close for stairs, it is a ladder.
  const drop = Math.max(2, Math.round((home - 96 - y) / STEP)) * STEP;
  to(Math.abs(ladder - x) < 24 ? 'ladder' : 'wood', Math.abs(ladder - x) < 24 ? x : ladder, y + drop);
  to('ledge', ladder, y);
  to('ladder', ladder, home);
  to('floor', SEAT_X, home);
  return legs;
}

/**
 * Where a walker told to stop at `distance` actually stops. Between stepping stones there is nothing
 * to stand on, so they finish on a stone: the nearest, or the one `toward` points to (-1 or 1).
 */
export function settle(legs: Leg[], distance: number, toward = 0): number {
  const leg = legs.find((l) => distance <= l.from + l.length);
  if (!leg || (leg.kind !== 'stones' && leg.kind !== 'caps')) return distance;
  const hops = hopCount(leg.kind, leg.x0, leg.x1);
  const at = ((distance - leg.from) / leg.length) * hops;
  const stone = toward > 0 ? Math.ceil(at) : toward < 0 ? Math.floor(at) : Math.round(at);
  return leg.from + (leg.length * stone) / hops;
}

export function locate(legs: Leg[], distance: number): Spot {
  const leg = legs.find((l) => distance <= l.from + l.length) ?? legs[legs.length - 1];
  const p = Math.max(0, Math.min(1, (distance - leg.from) / leg.length));
  const facing = leg.x1 < leg.x0 ? -1 : 1;
  let x = leg.x0 + (leg.x1 - leg.x0) * p;
  let y = leg.y0 + (leg.y1 - leg.y0) * p;
  let air = 0;
  if (leg.kind === 'stone' || leg.kind === 'wood') {
    y = leg.y0 + Math.min(leg.y1 - leg.y0, Math.ceil((p * (leg.y1 - leg.y0)) / STEP - 0.001) * STEP);
  } else if (leg.kind === 'stones' || leg.kind === 'caps') {
    const hops = hopCount(leg.kind, leg.x0, leg.x1);
    const at = p * hops;
    const n = Math.min(hops - 1, Math.floor(at));
    const q = at - n;
    // Stand a moment on each stone, then jump to the next.
    const jump = Math.max(0, Math.min(1, (q - 0.25) / 0.75));
    x = leg.x0 + ((leg.x1 - leg.x0) * (n + jump)) / hops;
    air = jump > 0 && jump < 1 ? jump : 0;
    y = leg.y0 + ((leg.y1 - leg.y0) * (n + jump)) / hops - Math.sin(jump * Math.PI) * 11;
  } else if (leg.kind === 'bridge') {
    y += Math.sin(p * Math.PI) * 5;
  }
  return { x, y, kind: leg.kind, facing, air };
}

/** A floating shelf of rock with a grassy top, from x0 to x1 at height y. */
function island(s: Buffer, ink: Ink, x0: number, x1: number, y: number, rnd: () => number): void {
  const mid = (x0 + x1) / 2;
  const half = (x1 - x0) / 2;
  for (let x = x0; x <= x1; x++) {
    const depth = Math.round(4 + (1 - Math.abs(x - mid) / (half + 1)) * 10 + rnd() * 3);
    s.rect(x, y, 1, depth, ink.rock1);
    s.rect(x, y + depth - 2, 1, 2, ink.rock0);
    if (rnd() > 0.82) s.rect(x, y + 4 + Math.floor(rnd() * 4), 4, 2, ink.rock2);
    s.rect(x, y, 1, 2 + (rnd() > 0.7 ? 2 : 0), ink.leaf1);
    s.set(x, y, rnd() > 0.5 ? ink.leaf3 : ink.leaf2);
  }
}

/** Everything the walker steps on, drawn once. */
function scenery(legs: Leg[], ink: Ink, day: boolean, h: number): { world: Buffer; lamps: Array<[number, number]> } {
  const world = new Buffer(SCENE_W, h);
  const lamps: Array<[number, number]> = [];
  const rnd = random(77);
  const decor: Array<() => void> = [];

  world.object(ink.line, (s) => {
    let ledges = 0;
    for (const leg of legs) {
      const { x0, y0, x1, y1, kind } = leg;
      const lo = Math.round(Math.min(x0, x1));
      const hi = Math.round(Math.max(x0, x1));
      if (kind === 'ledge') {
        const from = lo - 7;
        const to = hi + 7;
        island(s, ink, from, to, y0, rnd);
        const which = ledges++ % 4;
        const edge = x0 < 50 ? from + 4 : to - 4;
        decor.push(() => {
          tuft(world, ink, from + 6, y0 - 1, y0);
          if (which === 0) foliage(world, ink, edge, y0 - 5, 6, 5, y0);
          if (which === 1) {
            flower(world, ink, edge, y0 - 1, ink.pink, 5);
            flower(world, ink, edge + 4, y0 - 1, ink.amber, 3);
          }
          if (which === 2) {
            world.rect(edge, y0 - 15, 1, 15, ink.wood2);
            world.rect(edge - 2, y0 - 20, 5, 6, ink.line);
            world.rect(edge - 1, y0 - 19, 3, 4, ink.glow);
            lamps.push([edge, y0 - 17]);
          }
          if (which === 3) {
            world.rect(edge, y0 - 9, 1, 9, ink.wood1);
            world.rect(edge - 4, y0 - 13, 9, 5, ink.wood3);
            world.rect(edge - 2, y0 - 11, 5, 1, ink.wood0);
          }
          // A vine trailing under the shelf.
          for (let i = 0; i < 18; i++) {
            const x = from + 5 + Math.round(Math.sin(i / 3));
            world.set(x, y0 + 8 + i, ink.leaf1);
            if (i % 4 === 1) world.rect(x + 1, y0 + 8 + i, 2, 1, ink.leaf3);
          }
        });
      } else if (kind === 'stone' || kind === 'wood') {
        const steps = Math.max(1, Math.round((y1 - y0) / STEP));
        const run = (x1 - x0) / steps;
        for (let i = 0; i <= steps; i++) {
          // Each tread is centred on where the walker stands for that step.
          const centre = x0 + run * (i - 0.5);
          const y = y0 + i * STEP;
          const x = Math.round(centre - Math.abs(run) / 2) - 1;
          const w = Math.ceil(Math.abs(run)) + 2;
          if (kind === 'stone') {
            s.rect(x, y, w, STEP + 3, ink.rock2);
            s.rect(x, y, w, 1, ink.rock3);
            s.rect(x, y + STEP + 1, w, 2, ink.rock0);
            if (rnd() > 0.6) s.rect(x + 1, y + 1, 3, 1, ink.leaf2);
          } else {
            s.rect(x, y, w, 2, ink.wood3);
            s.rect(x, y + 2, w, 1, ink.wood1);
            if (i % 3 === 1) s.rect(Math.round(centre), y + 3, 2, 12, ink.wood1);
          }
        }
        if (kind === 'wood') {
          // A handrail behind the walker.
          s.line(x0, y0 - 9, x1, y1 - 9, ink.wood2);
          for (let p = 0; p <= 1; p += 0.25) s.line(x0 + (x1 - x0) * p, y0 + (y1 - y0) * p - 9, x0 + (x1 - x0) * p, y0 + (y1 - y0) * p, ink.wood2);
        }
      } else if (kind === 'ladder') {
        for (let y = y0 - 6; y <= y1; y++) {
          s.set(x0 - 4, y, ink.wood2);
          s.set(x0 + 4, y, ink.wood2);
          if ((y - y0) % 4 === 0) s.rect(x0 - 3, y, 7, 1, ink.wood3);
        }
      } else if (kind === 'bridge') {
        for (let x = lo; x <= hi; x++) {
          const p = (x - lo) / Math.max(1, hi - lo);
          const sag = Math.round(Math.sin(p * Math.PI) * 5);
          if ((x - lo) % 5 !== 4) s.rect(x, y0 + sag, 1, 3, ink.wood3);
          s.set(x, y0 + sag + 3, ink.wood1);
          s.set(x, y0 + sag - 10, ink.wood2);
          if ((x - lo) % 10 === 0) s.line(x, y0 + sag - 10, x, y0 + sag, ink.wood2);
        }
        for (const x of [lo, hi]) s.rect(x - 1, y0 - 13, 3, 16, ink.wood1);
      } else if (kind === 'stones' || kind === 'caps') {
        const hops = hopCount(kind, x0, x1);
        for (let i = 1; i < hops; i++) {
          const x = Math.round(x0 + ((x1 - x0) * i) / hops);
          const y = Math.round(y0 + ((y1 - y0) * i) / hops);
          if (kind === 'caps') {
            s.rect(x - 2, y + 4, 4, 12, ink.wall);
            s.rect(x + 1, y + 4, 1, 12, ink.wallShade);
            const cap = i % 2 ? ink.coral : ink.violet;
            s.poly([[x - 8, y + 4], [x - 5, y + 1], [x - 2, y], [x + 2, y], [x + 5, y + 1], [x + 8, y + 4]], cap);
            s.rect(x - 8, y + 4, 17, 1, cap);
            for (const dx of [-4, 1, 5]) s.rect(x + dx, y + 2, 2, 1, ink.white);
          } else {
            s.rect(x - 6, y, 13, 2, ink.leaf2);
            s.poly([[x - 6, y + 2], [x + 6, y + 2], [x + 2, y + 8], [x - 2, y + 9]], ink.rock1);
            s.rect(x - 4, y + 2, 5, 2, ink.rock2);
          }
        }
      } else if (kind === 'floor') {
        s.rect(lo + 20, y0, Math.max(0, hi - lo - 14), 3, ink.wood2);
        s.rect(lo + 20, y0, Math.max(0, hi - lo - 14), 1, ink.wood3);
      }
    }
  });
  decor.forEach((draw) => draw());
  if (!day) for (const [x, y] of lamps) halo(world, ink.amber, x, y, 11, 0.3);
  return { world, lamps };
}

export interface Pointer {
  x: number;
  y: number;
}

/**
 * The left margin: a walk from the top of the page down to the workshop, with a cat and a puppy in
 * tow. `progress` (0 to 1) is how far down the page the visitor is; the walkers hurry to match it,
 * and the view follows them.
 */
export function createJourney(width: number, height: number, day: boolean, climb: number) {
  const ink = inks(day);
  const legs = route(width, height, climb);
  const end = legs[legs.length - 1].from + legs[legs.length - 1].length;
  const home = workshop(height, ink, day);
  const full = new Buffer(SCENE_W, height);
  const room = new Buffer(SCENE_W, height);
  const { world } = scenery(legs, ink, day, climb + height);
  const air = sky(height, ink, day, 5, 'left');
  const wildlife = critters(height, ink, day, 'left');
  const sprites = walkers(ink, day);

  let walked = -1;
  let camera = 0;
  let last = 0;
  let still = 0;
  /** Which way along the path they last walked: 1 down, -1 back up. */
  let heading = 1;
  const pets = { cat: 0, pup: 0 };

  return (t: number, progress: number, pointer?: Pointer): Buffer => {
    const goal = settle(legs, Math.max(0, Math.min(1, progress)) * end);
    const dt = Math.min(0.1, Math.max(0, t - last));
    last = t;
    if (walked < 0) {
      walked = goal;
      pets.cat = settle(legs, Math.max(0, goal - 17), -1);
      pets.pup = settle(legs, Math.max(0, goal - 33), -1);
    }
    // A long jump (a menu link) starts them close by, not at the far end of the page.
    if (Math.abs(goal - walked) > 420) walked = goal - Math.sign(goal - walked) * 220;
    const gap = goal - walked;
    const pace = Math.min(TOP_SPEED, Math.abs(gap) * 3.2 + 22) * dt;
    const moved = Math.abs(gap) <= pace ? gap : Math.sign(gap) * pace;
    walked += moved;
    still = Math.abs(moved) > 0.01 ? 0 : still + dt;
    const spot = locate(legs, walked);
    if (moved !== 0) heading = Math.sign(moved);
    const facing = heading * spot.facing;
    const arrived = end - walked < 1;

    const eye = Math.max(0, Math.min(climb, spot.y - height * ANCHOR));
    camera = camera === 0 && still > 0 ? eye : camera + (eye - camera) * Math.min(1, dt * 10 || 1);
    const view = Math.round(camera);

    full.clear();
    air.draw(full, t);
    const homeY = climb - view;
    if (homeY < height) {
      home.occupied = arrived;
      room.clear();
      room.blit(home.back);
      home.behind(room, t);
      room.blit(home.front);
      home.ahead(room, t);
      full.blit(room, 0, homeY);
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < SCENE_W; x++) {
        const color = world.data[(y + view) * SCENE_W + x];
        if (color) full.set(x, y, color);
      }
    }
    // Lamps on the way flicker.
    if (!day) {
      for (const leg of legs) {
        if (leg.kind !== 'ladder' || leg.y0 - view > height || leg.y1 - view < 0) continue;
        full.set(leg.x0 + 7, leg.y0 - view + ((t * 7) % 30), fade(ink.glow, 0.5 + Math.sin(t * 5) * 0.4));
      }
    }

    // The pets keep their places behind, whichever way the walk is going.
    (['cat', 'pup'] as const).forEach((name, i) => {
      const lag = Math.max(0, Math.min(end - 14 - i * 15, walked - heading * (17 + i * 16)));
      // They too wait on a stone, on their own side of the walker.
      const want = settle(legs, lag, -heading);
      const behind = want - pets[name];
      const step = Math.min(TOP_SPEED, Math.abs(behind) * 2.6 + 22) * dt;
      pets[name] += Math.abs(behind) <= step ? behind : Math.sign(behind) * step;
      if (Math.abs(behind) > 300) pets[name] = want;
      const at = locate(legs, pets[name]);
      const going = Math.abs(behind) > 1.2;
      const pose: PetPose = !going ? 'sit' : Math.floor(pets[name] / 4) % 2 ? 'walkA' : 'walkB';
      const look = going ? Math.sign(behind) * at.facing : Math.sign(spot.x - at.x) || 1;
      stamp(full, sprites[name][pose], at.x, at.y - view, look);
    });

    const near = pointer && Math.hypot(pointer.x - spot.x, pointer.y - (spot.y - view - 10)) < 16;
    if (!arrived) {
      let pose: HeroPose = 'stand';
      if (spot.kind === 'ladder') pose = Math.floor(walked / 5) % 2 ? 'climbA' : 'climbB';
      else if (spot.air) pose = 'hop';
      else if (still === 0) pose = (['walkA', 'walkB', 'walkC', 'walkB'] as const)[Math.floor(walked / 5) % 4];
      else if (near || (still > 2.5 && still % 7 < 1.4)) pose = Math.floor(t * 3) % 2 || !near ? 'wave' : 'stand';
      stamp(full, sprites.hero[pose], spot.x, spot.y - view, facing);
    }
    // A heart for a visitor who points at them, or after a quiet moment with the cat.
    if (near || (still > 5 && still % 9 < 1.6)) {
      const cat = locate(legs, pets.cat);
      const at = near ? spot : cat;
      const x = Math.round(at.x);
      const y = Math.round(at.y - view - (near ? 25 : 15) - Math.sin(t * 4));
      for (const [dx, dy, w] of [[-2, 0, 2], [1, 0, 2], [-2, 1, 5], [-1, 2, 3], [0, 3, 1]]) full.rect(x + dx, y + dy, w, 1, ink.coral);
    }
    wildlife.draw(full, t);
    return full;
  };
}
