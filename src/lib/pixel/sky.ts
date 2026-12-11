import { Buffer, random } from './buffer';
import { fade, type Ink } from './palette';
import { halo, SCENE_W } from './parts';

interface Layer {
  draw(target: Buffer, t: number): void;
}

type Side = 'left' | 'right';

/** What sits high above each scene: stars, a graph-shaped constellation and the moon, or the sun, clouds and birds. */
export function sky(h: number, ink: Ink, day: boolean, seed: number, side: Side): Layer {
  const rnd = random(seed);
  const horizon = h - 190;
  const stars = Array.from({ length: Math.max(0, Math.round(horizon / 5)) }, () => ({
    x: Math.floor(rnd() * 104),
    y: 6 + Math.floor(rnd() * Math.max(1, horizon)),
    phase: rnd() * 6,
    big: rnd() > 0.86,
  }));
  const clouds = [
    { y: Math.round(h * 0.16), x: 14, w: 34, speed: 1.4 },
    { y: Math.round(h * 0.34), x: 78, w: 24, speed: 2.2 },
  ];
  // The constellation is the knowledge graph again, written in the sky.
  const top = Math.max(26, Math.round(h * 0.2));
  const nodes: Array<[number, number]> = [[10, 14], [26, 2], [31, 24], [48, 17], [18, 37], [44, 40]];
  const edges = [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [2, 5]];

  const cloud = (target: Buffer, x: number, y: number, w: number) => {
    const lumps: Array<[number, number, number]> = [[0.2, 0, 0.17], [0.45, -4, 0.24], [0.72, -1, 0.19]];
    for (const [at, dy, r] of lumps) target.ellipse(x + w * at, y + dy, w * r, w * r * 0.55, ink.cloud);
    target.rect(x, y, w, 4, ink.cloud);
    target.rect(x + 2, y + 4, w - 4, 1, ink.cloudShade);
    target.dither(x + 3, y + 2, w - 6, 2, ink.cloudShade);
  };

  return {
    draw(target, t) {
      if (side === 'right') {
        // Moon or sun.
        const x = 30;
        const y = Math.max(30, Math.round(h * 0.13));
        halo(target, ink.orb, x, y, day ? 20 : 17, day ? 0.3 : 0.14);
        target.ellipse(x, y, 9, 9, ink.orb);
        if (day) {
          target.ellipse(x + 1, y + 1, 5, 5, ink.orbShade);
          target.ellipse(x - 1, y - 1, 5, 5, ink.orb);
        } else {
          for (const [dx, dy, r] of [[-3, -2, 2], [3, 3, 2], [4, -3, 1], [-2, 5, 1]]) target.ellipse(x + dx, y + dy, r, r, ink.orbShade);
        }
      }

      if (day) {
        for (const c of clouds) {
          const span = SCENE_W + c.w;
          const x = ((c.x + (side === 'right' ? 40 : 0) + t * c.speed) % span) - c.w;
          cloud(target, Math.round(x), c.y, c.w);
        }
        return;
      }

      for (const star of stars) {
        const twinkle = 0.55 + Math.sin(t * 1.4 + star.phase) * 0.4;
        target.set(star.x, star.y, fade(ink.star, twinkle));
        if (star.big && twinkle > 0.7) {
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) target.set(star.x + dx, star.y + dy, fade(ink.star, 0.35));
        }
      }
      if (side === 'left') {
        const lit = Math.floor(t / 1.6) % edges.length;
        edges.forEach(([a, b], i) =>
          target.line(nodes[a][0], top + nodes[a][1], nodes[b][0], top + nodes[b][1], fade(ink.blue, i === lit ? 0.7 : 0.22)));
        nodes.forEach(([x, y], i) => {
          const tone = i === 2 ? ink.amber : ink.mint;
          halo(target, tone, x, top + y, 3, 0.3);
          target.rect(x - (i === 2 ? 1 : 0), top + y - (i === 2 ? 1 : 0), i === 2 ? 3 : 1, i === 2 ? 3 : 1, tone);
        });
      }
      // Now and then, a shooting star.
      const period = side === 'left' ? 11 : 17;
      const flight = (t + (side === 'left' ? 4 : 9)) % period;
      if (flight < 0.9) {
        for (let i = 0; i < 12; i++) {
          target.set(100 - flight * 80 + i * 2, 30 + flight * 40 - i, fade(ink.star, (1 - i / 12) * (1 - flight / 0.9)));
        }
      }
    },
  };
}

/** Small life around the scene: fireflies at night, butterflies and birds by day. */
export function critters(h: number, ink: Ink, day: boolean, side: Side): Layer {
  const rnd = random(side === 'left' ? 41 : 43);
  const flies = Array.from({ length: day ? 3 : 12 }, () => ({
    x: 8 + rnd() * 90,
    y: h - 24 - rnd() * 190,
    phase: rnd() * 6,
    speed: 0.3 + rnd() * 0.5,
  }));
  return {
    draw(target, t) {
      flies.forEach((fly, i) => {
        const x = fly.x + Math.sin(t * fly.speed + fly.phase) * 9;
        const y = fly.y + Math.sin(t * fly.speed * 1.7 + fly.phase * 2) * 6;
        if (day) {
          const wing = [ink.coral, ink.violet, ink.amber][i % 3];
          const open = Math.floor(t * 7 + i) % 2 === 0;
          target.rect(x, y, 1, 3, ink.line);
          target.rect(x - (open ? 2 : 1), y - (open ? 0 : 1), open ? 2 : 1, 2, wing);
          target.rect(x + 1, y - (open ? 0 : 1), open ? 2 : 1, 2, wing);
        } else {
          const pulse = Math.max(0, Math.sin(t * 1.3 + fly.phase * 3));
          if (pulse < 0.15) return;
          halo(target, ink.amber, x, y, 3, pulse * 0.35);
          target.set(x, y, fade(ink.glow, pulse));
        }
      });
      if (!day) return;
      // A pair of birds crossing high up.
      for (let i = 0; i < 2; i++) {
        const x = ((t * 5 + i * 11 + (side === 'left' ? 20 : 70)) % (SCENE_W + 40)) - 20;
        const y = Math.round(h * (side === 'left' ? 0.24 : 0.27)) + i * 8 + Math.sin(t + i) * 3;
        const flap = Math.floor(t * 4 + i) % 2 === 0 ? -2 : 1;
        target.line(x - 3, y + flap, x, y, ink.bird);
        target.line(x, y, x + 3, y + flap, ink.bird);
      }
    },
  };
}
