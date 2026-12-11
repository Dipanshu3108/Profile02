import { Buffer, random } from './buffer';
import { fade, type Ink } from './palette';
import { cliff, flower, foliage, halo, pine, pot, ridge, SCENE_W, tuft, type Scene } from './parts';
import { critters, sky } from './sky';

/**
 * The right side: a greenhouse observatory over a waterfall, tended by a small robot. Authored with
 * x = 0 at the outer edge, like the workshop; the page mirrors it.
 */
export function observatory(h: number, ink: Ink, day: boolean): Scene {
  const back = new Buffer(SCENE_W, h);
  const front = new Buffer(SCENE_W, h);
  const at = (k: number) => h - k;
  const rnd = random(23);

  // ---------------------------------------------------------------- Distance
  ridge(back, ink.far, ink.farLit, at(100), 6, 9, (x) => 60 - x * 0.7);
  if (day) {
    for (let x = 6; x < 122; x += 5 + Math.floor(rnd() * 7)) pine(back, ink.mid, x, at(112 - x * 0.7) + 4, 9 + Math.floor(rnd() * 10));
  } else {
    for (let x = 40; x < 118; ) {
      const w = 5 + Math.floor(rnd() * 7);
      const tall = 16 + Math.floor(rnd() * 40);
      const top = at(64 + tall);
      back.rect(x, top, w, tall + 40, ink.mid);
      back.rect(x, top, w, 1, ink.midLit);
      back.rect(x, top, 1, tall, ink.midLit);
      for (let wy = top + 3; wy < at(64); wy += 4) {
        for (let wx = x + 2; wx < x + w - 1; wx += 3) {
          if (rnd() > 0.8) back.rect(wx, wy, 1, 2, rnd() > 0.6 ? ink.window : ink.windowCool);
        }
      }
      x += w + 2 + Math.floor(rnd() * 5);
    }
  }
  ridge(back, ink.mid, ink.midLit, at(56), 5, 4, (x) => 36 - x * 0.5);

  // ---------------------------------------------------------------- The tall crag
  cliff(front, ink, 0, 62, at(94), h, 71);
  cliff(front, ink, 0, 20, at(172), at(93), 72);

  // A cypress on the high ledge.
  front.object(ink.line, (s) => {
    s.rect(9, at(184), 2, 12, ink.wood1);
    s.ellipse(10, at(208), 8, 26, ink.leaf1);
    s.poly([[5, at(224)], [10, at(246)], [15, at(224)]], ink.leaf1);
    for (let i = 0; i < 190; i++) {
      const y = 184 + Math.floor(rnd() * 56);
      const x = 4 + Math.floor(rnd() * 13);
      if (s.get(x, at(y))) s.rect(x, at(y), 1, 2, x < 9 ? ink.leaf3 : x < 13 ? ink.leaf2 : ink.leaf0);
    }
  });

  // ---------------------------------------------------------------- The observatory greenhouse
  halo(front, ink.mint, 36, at(124), 40, day ? 0.06 : 0.13);
  front.object(ink.line, (s) => {
    // Glass body and dome.
    s.rect(17, at(128), 40, 33, ink.glass1);
    for (let y = at(152); y <= at(129); y++) {
      const t = (at(129) - y) / 23;
      const half = Math.round(20 * Math.sqrt(Math.max(0, 1 - t * t)));
      s.rect(37 - half, y, half * 2, 1, ink.glass1);
    }
  });
  front.rect(19, at(120), 36, 21, ink.glass0);
  // Plants behind the glass.
  for (const [x, k, r] of [[23, 101, 5], [31, 103, 7], [50, 102, 6]]) {
    foliage(front, ink, x, at(k), r, r - 1, 80 + x);
  }
  for (const [x, tone] of [[26, ink.pink], [33, ink.amber], [48, ink.coral], [52, ink.white]]) front.rect(x, at(107 + (x % 5)), 2, 2, tone);
  // A desk lamp inside, still on.
  front.rect(40, at(108), 7, 1, ink.wood3);
  front.rect(42, at(114), 3, 3, ink.glow);
  front.line(43, at(111), 43, at(108), ink.metal2);
  halo(front, ink.glow, 43, at(112), 9, day ? 0.2 : 0.35);
  // Frame: ribs, mullions, door.
  for (const x of [17, 27, 47, 56]) front.rect(x, at(128), 1, 33, ink.metal3);
  front.rect(17, at(128), 40, 2, ink.metal3);
  front.rect(17, at(112), 40, 1, ink.metal2);
  for (const spread of [20, 12, 4]) {
    for (let i = 0; i <= 46; i++) {
      const angle = (i / 46) * Math.PI;
      front.set(37 - Math.cos(angle) * spread, at(128) - Math.sin(angle) * 23, spread === 20 ? ink.metal3 : ink.metal2);
    }
  }
  front.object(ink.line, (s) => {
    s.rect(33, at(115), 10, 20, ink.wood1);
    s.rect(35, at(113), 6, 8, ink.glass2);
    s.set(41, at(103), ink.amber);
  });
  front.line(21, at(134), 26, at(144), ink.glassShine);
  front.line(23, at(133), 25, at(137), ink.glassShine);
  front.line(21, at(116), 25, at(122), ink.glassShine);
  // Base and finial.
  front.object(ink.line, (s) => {
    s.rect(15, at(97), 44, 4, ink.metal1);
    s.rect(15, at(97), 44, 1, ink.metal3);
    s.rect(36, at(156), 3, 5, ink.metal2);
    s.line(37, at(166), 37, at(156), ink.metal3);
  });
  // Telescope poking out of the dome.
  front.object(ink.line, (s) => {
    s.poly([[48, at(143)], [60, at(158)], [65, at(154)], [52, at(139)]], ink.metal2);
    s.line(50, at(143), 61, at(156), ink.metal3);
    s.poly([[59, at(160)], [62, at(162)], [68, at(156)], [66, at(153)]], ink.metal1);
  });

  // Railing along the crag.
  for (let x = 1; x < 63; x += 6) front.rect(x, at(100), 1, 6, ink.wood2);
  front.rect(0, at(101), 62, 1, ink.wood3);
  pot(front, ink, 10, at(95), 91, 1);
  pot(front, ink, 60, at(95), 92, 0);

  // ---------------------------------------------------------------- Waterfall ledge and pond bank
  cliff(front, ink, 46, 76, at(72), at(8), 73);
  // The pond.
  front.object(ink.line, (s) => {
    s.ellipse(84, at(9), 30, 9, ink.water1);
    s.rect(54, at(9), 62, 12, ink.water1);
    s.ellipse(84, at(11), 25, 5, ink.water2);
    s.rect(54, at(3), 62, 4, ink.water0);
  });
  // Bank with the robot's flower bed.
  cliff(front, ink, 0, 52, at(34), h, 74);
  // Stepping stones.
  for (const [x, k, w] of [[104, 6, 7], [114, 10, 5], [96, 2, 8]]) {
    front.object(ink.line, (s) => {
      s.ellipse(x, at(k), w / 2, 2, ink.rock2);
      s.rect(x - 2, at(k + 1), 4, 1, ink.rock3);
    });
  }
  // Lily pads.
  for (const [x, k] of [[88, 12], [96, 8], [78, 6]]) {
    front.ellipse(x, at(k), 4, 1, ink.leaf2);
    front.set(x + 1, at(k), ink.water2);
    front.set(x - 2, at(k + 1), ink.leaf3);
  }
  front.set(89, at(14), ink.pink);
  front.rect(88, at(13), 3, 1, ink.pink);

  // ---------------------------------------------------------------- The gardener robot
  front.object(ink.line, (s) => {
    // Treads.
    s.rect(15, at(39), 14, 5, ink.metal0);
    for (let x = 16; x < 28; x += 3) s.rect(x, at(37), 2, 2, ink.metal2);
    // Body.
    s.rect(17, at(50), 11, 11, ink.metal2);
    s.rect(17, at(50), 2, 11, ink.metal3);
    s.rect(26, at(50), 2, 11, ink.metal1);
    s.rect(20, at(47), 5, 4, ink.screen);
    // Neck and head.
    s.rect(21, at(53), 3, 3, ink.metal1);
    s.rect(16, at(63), 13, 10, ink.metal3);
    s.rect(26, at(63), 3, 10, ink.metal2);
    s.rect(18, at(61), 10, 6, ink.screen);
    // Antenna.
    s.line(22, at(68), 22, at(64), ink.metal2);
  });
  // Flower bed in front of it.
  front.object(ink.line, (s) => {
    s.rect(32, at(38), 18, 4, ink.wood2);
    s.rect(32, at(38), 18, 1, ink.wood3);
  });
  for (let x = 34; x < 49; x += 3) flower(front, ink, x, at(38), [ink.coral, ink.amber, ink.violet, ink.pink, ink.white][(x / 3) % 5 | 0], 3 + (x % 4));

  // ---------------------------------------------------------------- A cat on the high ledge
  front.object(ink.line, (s) => {
    s.ellipse(15, at(176), 5, 3, ink.cat);
    s.ellipse(19, at(178), 3, 3, ink.cat);
    s.set(17, at(182), ink.cat);
    s.set(21, at(182), ink.cat);
    s.rect(12, at(174), 8, 1, ink.catShade);
    for (const x of [12, 15]) s.rect(x, at(179), 1, 2, ink.catShade);
  });
  front.rect(18, at(178), 2, 1, ink.line);

  // Posts for the string of lights.
  front.object(ink.line, (s) => {
    s.rect(61, at(122), 2, 27, ink.wood2);
    s.rect(77, at(92), 2, 21, ink.wood2);
  });

  // ---------------------------------------------------------------- Greenery
  foliage(front, ink, 3, at(166), 9, 7, 93);
  foliage(front, ink, 2, at(92), 11, 8, 94);
  foliage(front, ink, 57, at(70), 7, 4, 95);
  foliage(front, ink, 6, at(14), 15, 12, 96);
  foliage(front, ink, 24, at(5), 14, 8, 97);
  foliage(front, ink, 1, at(38), 9, 10, 98);
  // Vines over the rock.
  for (const [x, k, len] of [[8, 92, 30], [28, 92, 18], [44, 92, 24], [16, 170, 20], [74, 70, 14], [4, 170, 34]]) {
    for (let i = 0; i < len; i++) {
      const vx = x + Math.round(Math.sin(i / 4));
      front.set(vx, at(k - i), ink.leaf1);
      if (i % 4 === 1) front.rect(vx + (i % 8 === 1 ? 1 : -2), at(k - i), 2, 1, ink.leaf3);
    }
  }
  for (let x = 6; x < 52; x += 7) tuft(front, ink, x + Math.floor(rnd() * 3), at(35), 100 + x);
  for (const [x, k] of [[5, 35], [11, 35], [44, 6], [50, 4], [112, 2], [40, 3], [51, 73], [66, 73]]) {
    flower(front, ink, x, at(k), [ink.pink, ink.amber, ink.coral, ink.white, ink.violet][(x + k) % 5], 3 + (x % 3));
  }
  // Reeds at the water's edge.
  for (const [x, tall] of [[108, 14], [111, 18], [114, 11], [56, 12], [53, 9]]) {
    front.line(x, at(2), x + 1, at(tall), ink.leaf2);
    front.rect(x + 1, at(tall + 3), 1, 4, ink.wood3);
  }

  const air = sky(h, ink, day, 17, 'right');
  const wildlife = critters(h, ink, day, 'right');

  return {
    back,
    front,
    behind(target, t) {
      air.draw(target, t);
    },
    ahead(target, t) {
      // The fall: from the ledge into the pond.
      for (let y = at(70); y < at(9); y++) {
        const spread = y < at(66) ? 0 : 1;
        for (let x = 66 - spread; x <= 72 + spread; x++) {
          const flow = (y - Math.floor(t * 34) + [0, 11, 4, 15, 7, 2, 13, 5, 9][x - 65]) % 17;
          const tone = flow < 0 ? flow + 17 : flow;
          target.set(x, y, tone < 4 ? ink.foam : tone < 11 ? ink.water2 : ink.water1);
        }
        target.set(65 - spread, y, ink.line);
        target.set(73 + spread, y, ink.line);
      }
      target.rect(62, at(72), 12, 2, ink.water2);
      target.rect(66, at(71), 8, 1, ink.foam);
      // Splash and ripples.
      for (let i = 0; i < 9; i++) {
        const life = (t * 1.8 + i * 0.37) % 1;
        const x = 69 + (i - 4) * (1 + life * 2.4);
        target.set(x, at(9 + Math.sin(life * Math.PI) * (3 + (i % 3) * 2)), fade(ink.foam, 1 - life * 0.7));
      }
      for (let i = 0; i < 3; i++) {
        const life = (t * 0.45 + i / 3) % 1;
        const reach = 8 + life * 28;
        for (let x = 74; x < 69 + reach; x++) {
          if (x > 69 + reach - 5) target.set(x, at(9 - life * 5 + i), fade(ink.foam, 0.55 * (1 - life)));
        }
      }
      // Glints on the pond.
      for (let i = 0; i < 6; i++) {
        if (Math.sin(t * 2 + i * 2.4) > 0.5) target.rect(76 + ((i * 13) % 36), at(4 + ((i * 7) % 11)), 3, 1, fade(ink.foam, 0.7));
      }

      // The robot: blinking eyes, a heartbeat on its chest, and it waters the bed.
      const blink = t % 4 > 3.82;
      for (const x of [20, 24]) target.rect(x, at(blink ? 58 : 59), 2, blink ? 1 : 2, ink.mint);
      target.rect(20 + (Math.floor(t * 5) % 5), at(45), 1, 1, ink.mint);
      target.set(22, at(69), Math.floor(t * 1.5) % 2 === 0 ? ink.coral : ink.amber);
      const pouring = t % 7 < 4.4;
      const tip = pouring ? 0 : 3;
      target.line(27, at(47), 31, at(46 + tip), ink.metal1);
      target.rect(31, at(49 + tip), 6, 5, ink.line);
      target.rect(32, at(48 + tip), 4, 3, ink.leaf3);
      target.line(36, at(47 + tip), 40, at(48), ink.metal3);
      if (pouring) {
        for (let i = 0; i < 4; i++) {
          const fall = (t * 2.4 + i / 4) % 1;
          target.set(40 + fall * 3 + (i % 2), at(47 - fall * 7), ink.foam);
        }
      }

      // The cat's tail.
      const flick = Math.round(Math.sin(t * 1.6) * 2);
      target.line(11, at(174), 8, at(172), ink.cat);
      target.line(8, at(172), 7 - flick, at(166), ink.cat);
      target.set(7 - flick, at(165), ink.white);
      if (t % 9 > 8) target.rect(18, at(178), 2, 1, ink.amber);

      // A string of lights down to the waterfall's ledge.
      const string = (p: number): [number, number] => [62 + p * 15, 121 - p * 30 - Math.sin(p * Math.PI) * 9];
      for (let i = 0; i < 12; i++) {
        const [x, k] = string(i / 12);
        const [nx, nk] = string((i + 1) / 12);
        target.line(x, at(k), nx, at(nk), ink.line);
        if (i % 3 !== 1) continue;
        const bright = 0.5 + Math.sin(t * 2 + i) * 0.5;
        halo(target, ink.amber, x, at(k - 3), 4, day ? 0.1 : 0.2 + bright * 0.15);
        target.rect(x - 1, at(k - 1), 3, 3, ink.amber);
        target.set(x, at(k - 2), bright > 0.5 ? ink.glow : ink.amber);
      }
      // Beacon on the finial.
      if (Math.floor(t) % 2 === 0) {
        halo(target, ink.coral, 37, at(167), 4, 0.35);
        target.set(37, at(167), ink.coral);
      }
      wildlife.draw(target, t);
    },
  };
}
