import { Buffer, random } from './buffer';
import { fade, type Ink } from './palette';
import { cliff, flower, foliage, halo, pine, pot, ridge, SCENE_W, tuft, type Scene } from './parts';

/** The left side: a workshop on a terrace under an old tree. x = 0 is the outer edge of the page. */
export function workshop(h: number, ink: Ink, day: boolean): Scene {
  const back = new Buffer(SCENE_W, h);
  const front = new Buffer(SCENE_W, h);
  const at = (k: number) => h - k;
  const rnd = random(11);

  // ---------------------------------------------------------------- Distance
  ridge(back, ink.far, ink.farLit, at(112), 7, 3, (x) => 44 - x * 0.62);
  if (day) {
    for (let x = 4; x < 122; x += 5 + Math.floor(rnd() * 7)) pine(back, ink.mid, x, at(94 - x * 0.62) + 4, 9 + Math.floor(rnd() * 9));
  } else {
    // A city on the horizon.
    for (let x = 18; x < 116; ) {
      const w = 6 + Math.floor(rnd() * 7);
      const tall = 28 + Math.floor(rnd() * 46 * (1 - x / 170));
      const top = at(70 + tall);
      back.rect(x, top, w, tall + 40, ink.mid);
      back.rect(x, top, w, 1, ink.midLit);
      back.rect(x, top, 1, tall, ink.midLit);
      if (rnd() > 0.6) back.rect(x + (w >> 1), top - 6, 1, 6, ink.midLit);
      for (let wy = top + 3; wy < at(70); wy += 4) {
        for (let wx = x + 2; wx < x + w - 1; wx += 3) {
          if (rnd() > 0.78) back.rect(wx, wy, 1, 2, rnd() > 0.5 ? ink.window : ink.windowCool);
        }
      }
      x += w + 1 + Math.floor(rnd() * 4);
    }
  }
  ridge(back, ink.mid, ink.midLit, at(68), 5, 8, (x) => 26 - x * 0.44);

  // Turbine masts; their blades turn in `behind`.
  const turbines = [
    { x: 74, hub: 152, arm: 21, speed: 0.9 },
    { x: 100, hub: 126, arm: 15, speed: 1.25 },
  ];
  for (const turbine of turbines) {
    back.poly([[turbine.x - 1, at(turbine.hub)], [turbine.x + 1, at(turbine.hub)], [turbine.x + 2, at(60)], [turbine.x - 2, at(60)]], ink.mastShade);
    back.line(turbine.x - 1, at(turbine.hub), turbine.x - 2, at(60), ink.mast);
    back.line(turbine.x + 2, at(turbine.hub), turbine.x + 3, at(60), ink.metal1);
  }

  // ---------------------------------------------------------------- The old tree
  front.object(ink.line, (s) => {
    s.poly([[0, at(0)], [0, at(214)], [7, at(210)], [10, at(150)], [9, at(90)], [14, at(30)], [18, at(0)]], ink.wood1);
    // Boughs.
    s.poly([[6, at(182)], [30, at(196)], [50, at(197)], [58, at(193)], [58, at(191)], [30, at(190)], [8, at(170)]], ink.wood1);
    s.poly([[8, at(200)], [26, at(222)], [34, at(224)], [14, at(194)]], ink.wood1);
    for (let k = 4; k < 205; k += 5) {
      const x = 1 + Math.floor(rnd() * 8);
      s.line(x, at(k), x, at(k + 3 + Math.floor(rnd() * 5)), rnd() > 0.4 ? ink.wood0 : ink.wood2);
    }
    s.line(9, at(186), 30, at(195), ink.wood2);
    s.line(30, at(195), 56, at(194), ink.wood2);
  });
  foliage(front, ink, 8, at(232), 24, 18, 21);
  foliage(front, ink, 32, at(226), 20, 13, 22);
  foliage(front, ink, 2, at(206), 14, 12, 23);
  foliage(front, ink, 51, at(206), 12, 8, 24);
  foliage(front, ink, 24, at(244), 17, 10, 25);
  foliage(front, ink, 61, at(197), 7, 5, 26);
  // Hanging vines.
  for (const [x, k, len] of [[14, 196, 26], [22, 214, 14], [40, 214, 10], [4, 194, 40], [58, 192, 12]]) {
    for (let i = 0; i < len; i++) {
      const vx = x + Math.round(Math.sin(i / 4) * 1);
      front.set(vx, at(k - i), ink.leaf1);
      if (i % 4 === 1) front.rect(vx + (i % 8 === 1 ? 1 : -2), at(k - i), 2, 1, ink.leaf3);
    }
  }

  // ---------------------------------------------------------------- Terraces
  cliff(front, ink, 0, 98, at(26), h, 31);
  cliff(front, ink, 0, 80, at(56), at(25), 32);

  // Stone steps from the lower terrace up to the house.
  for (let i = 0; i < 7; i++) {
    front.object(ink.line, (s) => {
      s.rect(80 + i * 2, at(53 - i * 4), 9, 3, ink.rock2);
      s.rect(80 + i * 2, at(53 - i * 4), 9, 1, ink.rock3);
    });
  }

  // ---------------------------------------------------------------- The workshop
  front.object(ink.line, (s) => {
    // Walls and the open room.
    s.rect(13, at(108), 60, 51, ink.wall);
    for (let k = 62; k < 106; k += 6) s.rect(13, at(k), 60, 1, ink.wallShade);
    s.rect(18, at(102), 50, 45, ink.room);
    s.rect(18, at(102), 50, 5, ink.roomShade);
    s.rect(18, at(102), 3, 45, ink.roomShade);
    // Floor boards.
    s.rect(13, at(58), 60, 2, ink.wood2);
    // Posts and beam.
    s.rect(15, at(106), 3, 49, ink.wood1);
    s.rect(68, at(106), 3, 49, ink.wood1);
    s.rect(15, at(106), 1, 49, ink.wood3);
    s.rect(68, at(106), 1, 49, ink.wood3);
    s.rect(13, at(108), 60, 3, ink.wood2);
  });
  halo(front, ink.glow, 44, at(84), 24, day ? 0.16 : 0.2);

  // Bookshelf.
  for (const shelf of [92, 82]) {
    front.rect(20, at(shelf), 16, 1, ink.wood1);
    for (let x = 21; x < 35; x += 2) {
      const tall = 4 + Math.floor(rnd() * 3);
      if (rnd() > 0.18) front.rect(x, at(shelf) - tall, 2, tall, [ink.coral, ink.blue, ink.violet, ink.leaf3, ink.amber][Math.floor(rnd() * 5)]);
    }
  }
  // A pinned drawing of a graph.
  front.rect(24, at(75), 11, 9, ink.white);
  front.line(26, at(73), 30, at(70), ink.blue);
  front.line(30, at(70), 33, at(73), ink.blue);
  for (const [x, y] of [[26, 73], [30, 70], [33, 73], [29, 68]]) front.set(x, at(y), ink.coral);

  // Hanging lamp.
  front.line(52, at(105), 52, at(97), ink.line);
  front.object(ink.line, (s) => s.poly([[50, at(97)], [54, at(97)], [57, at(93)], [47, at(93)]], ink.leaf2));
  front.rect(50, at(92), 5, 1, ink.glow);

  // Desk, monitor and keyboard.
  front.object(ink.line, (s) => {
    s.rect(38, at(72), 29, 2, ink.wood3);
    s.rect(40, at(70), 2, 12, ink.wood1);
    s.rect(63, at(70), 2, 12, ink.wood1);
  });
  front.object(ink.line, (s) => {
    s.rect(43, at(89), 21, 13, ink.metal1);
    s.rect(44, at(88), 19, 11, ink.screen);
    s.rect(52, at(76), 3, 3, ink.metal1);
    s.rect(49, at(73), 9, 1, ink.metal2);
  });
  // A mug.
  front.object(ink.line, (s) => s.rect(60, at(76), 3, 4, ink.coral));

  // The chair, waiting when the engineer is out walking.
  front.object(ink.line, (s) => {
    s.rect(34, at(64), 13, 2, ink.metal1);
    s.rect(40, at(62), 2, 3, ink.metal0);
    s.rect(35, at(59), 12, 1, ink.metal0);
  });
  const seat = new Buffer(SCENE_W, h);
  // The engineer, from behind, in headphones.
  seat.object(ink.line, (s) => {
    // Chair.
    s.rect(34, at(64), 13, 2, ink.metal1);
    s.rect(40, at(62), 2, 3, ink.metal0);
    s.rect(35, at(59), 12, 1, ink.metal0);
    // Body and head.
    s.poly([[34, at(65)], [47, at(65)], [46, at(75)], [43, at(77)], [38, at(77)], [35, at(75)]], ink.shirt);
    s.line(46, at(74), 47, at(66), ink.shirtShade);
    s.line(44, at(73), 51, at(72), ink.shirt);
    s.set(52, at(72), ink.skin);
    s.rect(39, at(78), 4, 1, ink.skin);
    s.ellipse(40.5, at(82), 3.5, 3.5, ink.hair);
    s.line(36, at(84), 45, at(84), ink.metal3);
    s.rect(36, at(83), 2, 3, ink.metal3);
    s.rect(44, at(83), 2, 3, ink.metal3);
  });
  seat.rect(38, at(65), 1, 8, ink.shirtShade);

  // Roof with solar panels.
  front.object(ink.line, (s) => {
    s.poly([[7, at(108)], [17, at(123)], [66, at(123)], [80, at(108)]], ink.roof1);
    for (let k = 111; k < 123; k += 4) s.line(12, at(k), 74, at(k), ink.roof0);
    s.line(17, at(123), 66, at(123), ink.roof2);
    s.rect(7, at(108), 74, 2, ink.roof0);
  });
  for (const x of [22, 38, 54]) {
    front.object(ink.line, (s) => {
      s.poly([[x, at(112)], [x + 4, at(121)], [x + 16, at(121)], [x + 13, at(112)]], ink.panel0);
      s.line(x + 2, at(116), x + 14, at(116), ink.panel1);
      for (const dx of [4, 8]) s.line(x + dx, at(112), x + dx + 4, at(121), ink.panel1);
      s.line(x + 5, at(120), x + 8, at(120), ink.panelShine);
    });
  }
  // Chimney pipe and a small dish.
  front.object(ink.line, (s) => {
    s.rect(60, at(134), 4, 11, ink.metal1);
    s.rect(59, at(136), 6, 2, ink.metal2);
    s.line(26, at(123), 26, at(132), ink.metal2);
    s.ellipse(24, at(134), 5, 3, ink.metal3);
    s.ellipse(24, at(135), 4, 2, ink.metal2);
    s.line(24, at(134), 29, at(139), ink.metal2);
  });

  // ---------------------------------------------------------------- Garden
  pot(front, ink, 76, at(57), 41);
  pot(front, ink, 10, at(57), 42, 2);
  pot(front, ink, 33, at(27), 44, 1);
  pot(front, ink, 45, at(27), 45, 0);

  // A crate and a leaning signal lamp on the lower terrace.
  front.object(ink.line, (s) => {
    s.rect(55, at(38), 12, 11, ink.wood2);
    s.rect(55, at(38), 12, 2, ink.wood3);
    s.line(55, at(36), 66, at(28), ink.wood1);
  });
  front.object(ink.line, (s) => {
    s.rect(89, at(46), 2, 20, ink.wood1);
    s.rect(87, at(53), 6, 7, day ? ink.glow : ink.amber);
    s.rect(86, at(55), 8, 2, ink.metal0);
  });
  if (!day) halo(front, ink.amber, 90, at(50), 11, 0.28);

  foliage(front, ink, 6, at(20), 14, 11, 51);
  foliage(front, ink, 22, at(8), 13, 9, 52);
  foliage(front, ink, 2, at(40), 8, 9, 53);
  foliage(front, ink, 82, at(5), 12, 7, 54);

  for (let x = 4; x < 96; x += 7) tuft(front, ink, x + Math.floor(rnd() * 4), at(27), 60 + x);
  const blooms = [ink.pink, ink.amber, ink.coral, ink.white, ink.violet];
  for (const [x, k] of [[26, 27], [30, 27], [71, 27], [76, 27], [93, 27], [3, 58], [75, 58], [48, 6], [58, 9], [66, 5], [38, 3]]) {
    flower(front, ink, x, at(k), blooms[(x + k) % blooms.length], 3 + (x % 3));
  }
  // Night: crystals glow among the rocks.
  const crystals: Array<[number, number, number]> = [[62, 10, 9], [67, 9, 5], [58, 8, 4]];
  for (const [x, k, tall] of crystals) {
    front.object(ink.line, (s) => {
      s.poly([[x - 2, at(k - 2)], [x - 2, at(k + tall - 3)], [x, at(k + tall)], [x + 2, at(k + tall - 3)], [x + 2, at(k - 2)]], day ? ink.rock3 : ink.mint);
      s.line(x - 1, at(k), x - 1, at(k + tall - 3), day ? ink.white : ink.glassShine);
    });
  }
  if (!day) halo(front, ink.mint, 62, at(12), 12, 0.22);

  const scene: Scene = {
    occupied: true,
    back,
    front,
    behind(target, t) {
      for (const turbine of turbines) {
        const hubY = at(turbine.hub);
        for (let blade = 0; blade < 3; blade++) {
          const angle = t * turbine.speed + (blade * Math.PI * 2) / 3;
          const ex = turbine.x + Math.cos(angle) * turbine.arm;
          const ey = hubY + Math.sin(angle) * turbine.arm;
          target.line(turbine.x, hubY + 1, ex, ey + 1, ink.metal2);
          target.line(turbine.x, hubY, ex, ey, ink.mast);
          target.line(
            turbine.x + Math.cos(angle + 0.5) * 3, hubY + Math.sin(angle + 0.5) * 3,
            turbine.x + Math.cos(angle) * turbine.arm * 0.7, hubY + Math.sin(angle) * turbine.arm * 0.7,
            ink.mastShade,
          );
        }
        target.rect(turbine.x - 1, hubY - 1, 3, 3, ink.mast);
        if (!day && Math.floor(t * 1.2 + turbine.x) % 2 === 0) target.set(turbine.x, hubY, ink.coral);
      }
    },
    ahead(target, t) {
      if (scene.occupied) target.blit(seat);
      // The screen: a small knowledge graph, with a pulse travelling its edges.
      const nodes: Array<[number, number]> = [[47, 85], [53, 82], [59, 86], [57, 79], [48, 80]];
      const edges = [[0, 1], [1, 2], [1, 3], [1, 4], [2, 3]];
      for (const [a, b] of edges) target.line(nodes[a][0], at(nodes[a][1]), nodes[b][0], at(nodes[b][1]), fade(ink.blue, 0.55));
      const [from, to] = edges[Math.floor(t / 0.9) % edges.length];
      const step = (t / 0.9) % 1;
      nodes.forEach(([x, k], i) => target.set(x, at(k), i === 1 ? ink.amber : ink.mint));
      target.set(nodes[from][0] + (nodes[to][0] - nodes[from][0]) * step, at(nodes[from][1] + (nodes[to][1] - nodes[from][1]) * step), ink.glassShine);
      // The head nods to the music.
      if (scene.occupied && Math.floor(t / 0.55) % 6 === 0) target.line(39, at(86), 42, at(86), ink.hair);

      // Steam from the mug.
      for (let i = 0; i < 3; i++) {
        const rise = (t * 3 + i * 3) % 9;
        target.set(61 + Math.round(Math.sin(rise + i)), at(78 + rise), fade(ink.white, 0.55 - rise / 20));
      }
      // Smoke from the pipe.
      for (let i = 0; i < 4; i++) {
        const rise = (t * 4 + i * 8) % 32;
        const r = 1 + rise / 12;
        target.ellipse(62 + Math.sin(rise / 6 + i) * 2 + rise / 5, at(139 + rise), r, r, fade(ink.white, 0.3 * (1 - rise / 32)));
      }

      // Lanterns on the boughs, swaying.
      for (const [x, k, len, phase] of [[36, 190, 18, 0], [54, 191, 8, 2.1]]) {
        const sway = Math.round(Math.sin(t * 1.1 + phase) * 1.4);
        const lx = x + sway;
        const ly = at(k - len);
        target.line(x, at(k), lx, ly, ink.line);
        const flicker = 0.2 + Math.sin(t * 7 + phase * 3) * 0.03 + Math.sin(t * 13 + phase) * 0.02;
        halo(target, ink.amber, lx, ly + 5, 11, day ? flicker * 0.5 : flicker);
        target.rect(lx - 3, ly, 7, 1, ink.line);
        target.rect(lx - 2, ly + 1, 5, 1, ink.metal1);
        target.rect(lx - 3, ly + 2, 7, 7, ink.line);
        target.rect(lx - 2, ly + 2, 5, 7, ink.amber);
        target.rect(lx - 1, ly + 3, 3, 5, ink.glow);
        target.rect(lx, ly + 2, 1, 7, ink.metal1);
        target.rect(lx - 2, ly + 9, 5, 1, ink.metal1);
      }
    },
  };
  return scene;
}
