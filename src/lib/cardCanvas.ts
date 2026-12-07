/*
 * The two canvases behind a project card's hover: a ripple of pixels, and the project's own piece of
 * the knowledge graph. Pure drawing; useCardHover decides when to call it.
 */

export interface CardSkill {
  label: string;
  focus: boolean;
}

export interface Point {
  x: number;
  y: number;
}

interface Frame {
  /** 0 at rest, 1 fully open. */
  progress: number;
  time: number;
  still: boolean;
}

/** Nodes drift this far (px) around their resting place. */
const DRIFT = 3;
/** How close (px) the pointer has to be to draw a node toward it, and how strongly. */
const REACH = 140;
const PULL = 0.28;
const PIXEL_GAP = 10;

/** Sizes the canvas to the card at device resolution, cleared, with CSS pixel units. */
function prepare(canvas: HTMLCanvasElement) {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
  }
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(ratio, 0, 0, ratio, 0, 0);
  ctx?.clearRect(0, 0, width, height);
  // Canvases can't resolve CSS variables, so the card's colours are read from the element.
  const style = getComputedStyle(canvas);
  const color = (name: string) => style.getPropertyValue(name).trim();
  return { ctx, width, height, color, font: style.fontFamily };
}

/** Squares in the card's colour that spread from where the pointer came in, then twinkle. */
export function drawPixels(canvas: HTMLCanvasElement, from: Point, { progress, time, still }: Frame) {
  const { ctx, width, height, color } = prepare(canvas);
  if (!ctx || progress <= 0) return;
  const reach = progress * Math.hypot(width, height);
  ctx.fillStyle = color('--hue');
  for (let x = 4; x < width; x += PIXEL_GAP) {
    for (let y = 4; y < height; y += PIXEL_GAP) {
      const passed = reach - Math.hypot(x - from.x, y - from.y);
      if (passed <= 0) continue;
      // A fixed per-pixel value, so each square keeps its own brightness and rhythm.
      const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
      const twinkle = still ? 0.6 : 0.5 + 0.5 * Math.sin(time / 320 + seed * 12);
      ctx.globalAlpha = Math.min(1, passed / 60) * seed * twinkle * 0.4;
      ctx.fillRect(x, y, 3, 3);
    }
  }
  ctx.globalAlpha = 1;
}

interface GraphArea {
  /** Vertical band of the card (px from its top) that the graph may use. */
  top: number;
  bottom: number;
  pointer: Point | null;
}

/** The project in the middle, its skills around it, pulses running out along the links. */
export function drawSkillGraph(canvas: HTMLCanvasElement, skills: CardSkill[], area: GraphArea, { progress, time, still }: Frame) {
  const { ctx, width, color, font } = prepare(canvas);
  if (!ctx || progress <= 0 || skills.length === 0) return;
  const hue = color('--hue');
  const amber = color('--amber');
  const cx = width / 2;
  const cy = (area.top + area.bottom) / 2;
  const rx = width * 0.3;
  const ry = Math.max(24, (area.bottom - area.top) / 2 - 22);

  const nodes = skills.map((skill, i) => {
    const angle = -Math.PI / 3 + (i * Math.PI * 2) / skills.length;
    // Each node leaves a moment after the one before, overshoots slightly, and settles.
    const t = Math.max(0, Math.min(1, progress * 1.6 - i * 0.1));
    const spring = t === 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;
    let x = cx + Math.cos(angle) * rx * spring + (still ? 0 : Math.sin(time / 900 + i * 1.7) * DRIFT);
    let y = cy + Math.sin(angle) * ry * spring + (still ? 0 : Math.cos(time / 1100 + i * 2.3) * DRIFT);
    if (area.pointer && !still) {
      const dx = area.pointer.x - x;
      const dy = area.pointer.y - y;
      const pull = Math.max(0, 1 - Math.hypot(dx, dy) / REACH) * PULL;
      x += dx * pull;
      y += dy * pull;
    }
    return { ...skill, x, y, t, i, cos: Math.cos(angle), sin: Math.sin(angle) };
  });

  ctx.lineWidth = 1;
  for (const node of nodes) {
    ctx.globalAlpha = node.t * 0.55;
    ctx.strokeStyle = node.focus ? amber : hue;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(node.x, node.y);
    ctx.stroke();
    if (!still && node.t === 1) {
      const along = (time / 1300 + node.i * 0.17) % 1;
      ctx.globalAlpha = 1 - along * 0.5;
      ctx.fillStyle = color('--ink');
      ctx.beginPath();
      ctx.arc(cx + (node.x - cx) * along, cy + (node.y - cy) * along, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // The project itself: a hexagon, as in the 3D graph.
  ctx.globalAlpha = progress;
  ctx.fillStyle = hue;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) ctx.lineTo(cx + 12 * Math.cos((i * Math.PI) / 3), cy + 12 * Math.sin((i * Math.PI) / 3));
  ctx.fill();

  ctx.font = `500 11px ${font}`;
  for (const node of nodes) {
    ctx.globalAlpha = node.t;
    ctx.fillStyle = node.focus ? amber : hue;
    ctx.beginPath();
    ctx.arc(node.x, node.y, node.focus ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Labels grow away from the middle, so the two on top (or bottom) can't run into each other.
    const label = `${node.focus ? '✦ ' : ''}${node.label}`;
    const length = ctx.measureText(label).width;
    const centred = Math.abs(node.cos) < 0.2 || Math.abs(node.cos) > 0.9;
    const start = centred ? node.x - length / 2 : node.cos > 0 ? node.x - 12 : node.x + 12 - length;
    ctx.fillStyle = node.focus ? amber : color('--ink-soft');
    ctx.fillText(label, Math.max(8, Math.min(width - length - 8, start)), node.y + (node.sin < -0.2 ? -11 : 18));
  }
  ctx.globalAlpha = 1;
}
