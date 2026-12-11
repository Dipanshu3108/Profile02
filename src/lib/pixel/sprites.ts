import { Buffer, type Color } from './buffer';
import type { Ink } from './palette';

/**
 * The walkers, drawn as text: one character per art pixel, facing right. Each sprite gets an
 * outline and is placed by the middle of its bottom edge (its feet).
 */
const HERO_TOP = [
  '....mmm....',
  '...mhhhm...',
  '..hmhhhhh..',
  '..MMhsses..',
  '..MMhssss..',
  '...hhsss...',
  '....ss.....',
];
const HERO_BODY = ['...tttt....', '..bTttttt..', '..bTtttts..', '..bTtttt...', '...TTtt....', '...pppp....'];

const HERO = {
  stand: [...HERO_TOP, ...HERO_BODY, '...pPpp....', '...pP.pp...', '...pP.pp...', '...ww.www..'],
  walkA: [...HERO_TOP, ...HERO_BODY, '..pPppp....', '.pP...pp...', '.pP....pp..', '.ww....www.'],
  walkB: [...HERO_TOP, ...HERO_BODY, '...pPpp....', '....Pp.....', '....Pp.....', '....www....'],
  walkC: [...HERO_TOP, ...HERO_BODY, '...ppPp....', '..pp..pP...', '..pp...pP..', '..www..ww..'],
  hop: [...HERO_TOP, '.s.tttt.s..', '..tTtttt...', '..bTtttt...', '..bTtttt...', '...TTtt....', '...pppp....', '..pPpppp...', '..ww...ww..'],
  wave: [...HERO_TOP.slice(0, 5), '...hhsss.s.', '....ss...t.', '...ttttttt.', '..bTtttt...', '..bTtttt...', '..bTtttt...', '...TTtt....', '...pppp....', '...pPpp....', '...pP.pp...', '...pP.pp...', '...ww.www..'],
  // From behind, on a ladder.
  climbA: ['....mmm....', '.s.mhhhm...', '.t.mhhhm...', '.t.MhhhM...', '.t.MhhhM.s.', '.t..hhh..t.', '..t.hhh..t.', '..ttbbbttt.', '...tbbbt...', '...tbbbt...', '...tbbbt...', '...TTTT....', '...pppp....', '...pp.pp...', '...pp.ww...', '...pp......', '...ww......'],
  climbB: ['....mmm....', '...mhhhm.s.', '...mhhhm.t.', '...MhhhM.t.', '.s.MhhhM.t.', '.t..hhh..t.', '.t..hhh.t..', '.tttbbbtt..', '...tbbbt...', '...tbbbt...', '...tbbbt...', '...TTTT....', '...pppp....', '...pp.pp...', '...ww.pp...', '......pp...', '......ww...'],
};

const CAT = {
  walkA: ['........c.c.', 'c.......cccc', 'c.......cece', '.c..cCcccccc', '..cccccCccw.', '..cccccccc..', '..c..c.c..c.', '.c...c.c...c'],
  walkB: ['........c.c.', '.c......cccc', 'c.......cece', 'c...cCcccccc', '.ccccccCccw.', '..cccccccc..', '...cc...cc..', '...cc...cc..'],
  sit: ['....c.c.', '....cccc', '....cece', '....cccw', '...cCcw.', '..ccccw.', 'c.cCccc.', '.cccccc.'],
};

const PUP = {
  walkA: ['........dd..', 'd......DddD.', 'd......Ddede', '.d.....Ddddn', '..ddddddww..', '..dddddddw..', '..d..d.d..d.', '..d..d.d..d.'],
  walkB: ['........dd..', '.d.....DddD.', '.d.....Ddede', '.d.....Ddddn', '..ddddddww..', '..dddddddw..', '...dd...dd..', '...dd...dd..'],
  sit: ['....dd..', '...DddD.', '...Ddede', '...Ddddn', '...ddww.', '..ddddw.', 'dddDddd.', '.dddddd.'],
};

export type Pose<T> = keyof T;
export type HeroPose = Pose<typeof HERO>;
export type PetPose = Pose<typeof CAT>;
type Sheet<T> = Record<keyof T, [Buffer, Buffer]>;

function bake<T extends Record<string, string[]>>(art: T, colors: Record<string, Color>, line: Color): Sheet<T> {
  const entries = Object.entries(art).map(([name, rows]) => {
    const w = Math.max(...rows.map((row) => row.length)) + 2;
    const pair = [false, true].map((flip) => {
      const out = new Buffer(w, rows.length + 2);
      out.object(line, (sheet) => {
        rows.forEach((row, y) => {
          [...row].forEach((char, x) => {
            if (char !== '.') sheet.set(flip ? w - 2 - x : x + 1, y + 1, colors[char]);
          });
        });
      });
      return out;
    });
    return [name, pair];
  });
  return Object.fromEntries(entries) as Sheet<T>;
}

export function walkers(ink: Ink, day: boolean) {
  const hero = bake(HERO, {
    m: ink.metal3, M: ink.coral, h: ink.hair, s: ink.skin, e: ink.hair,
    t: day ? ink.shirt : ink.blue, T: day ? ink.shirtShade : ink.shirt,
    b: ink.amber, p: day ? ink.panel0 : ink.metal2, P: day ? ink.panel1 : ink.metal1, w: ink.white,
  }, ink.line);
  const cat = bake(CAT, { c: ink.cat, C: ink.catShade, e: ink.line, w: ink.white }, ink.line);
  const pup = bake(PUP, { d: ink.pup, D: ink.pupShade, e: ink.line, n: ink.line, w: ink.white }, ink.line);
  return { hero, cat, pup };
}

/** Places a sprite so the middle of its feet is at (x, y). */
export function stamp(target: Buffer, sprite: [Buffer, Buffer], x: number, y: number, facing: number): void {
  const image = sprite[facing < 0 ? 1 : 0];
  target.blit(image, Math.round(x - image.w / 2), Math.round(y - image.h + 2));
}
