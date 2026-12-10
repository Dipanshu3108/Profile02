import { useEffect, useMemo, useRef } from 'react';
import type { GraphData, GraphNode } from '../lib/graph';
import type { Theme } from '../lib/theme';
import { GRAPH_PALETTE } from './graphColors';

type Point = { x: number; y: number; z: number };

/**
 * A small force layout of the real graph, run once. Deliberately tiny: the 3D view keeps the full
 * simulation in its own lazy chunk, and the hero only needs a believable shape.
 */
function layout(graph: GraphData): Map<string, Point> {
  const count = graph.nodes.length;
  // Start evenly on a sphere (golden angle), so the result is the same on every visit.
  const points = graph.nodes.map((node, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const r = Math.sqrt(1 - y * y);
    const angle = i * 2.39996;
    const spread = node.type === 'profile' ? 0 : 100;
    return { x: Math.cos(angle) * r * spread, y: y * spread, z: Math.sin(angle) * r * spread };
  });
  const index = new Map(graph.nodes.map((node, i) => [node.id, i]));

  for (let step = 0; step < 220; step += 1) {
    const cooling = 1 - step / 220;
    const force = points.map((p) => ({ x: -p.x * 0.02, y: -p.y * 0.02, z: -p.z * 0.02 }));
    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        const dx = points[i].x - points[j].x;
        const dy = points[i].y - points[j].y;
        const dz = points[i].z - points[j].z;
        const push = 260 / Math.max(40, dx * dx + dy * dy + dz * dz);
        force[i].x += dx * push; force[i].y += dy * push; force[i].z += dz * push;
        force[j].x -= dx * push; force[j].y -= dy * push; force[j].z -= dz * push;
      }
    }
    for (const edge of graph.edges) {
      const a = index.get(edge.source)!;
      const b = index.get(edge.target)!;
      const dx = points[b].x - points[a].x;
      const dy = points[b].y - points[a].y;
      const dz = points[b].z - points[a].z;
      const d = Math.hypot(dx, dy, dz) || 1;
      const pull = ((d - 30) / d) * (edge.faint ? 0.01 : 0.04);
      force[a].x += dx * pull; force[a].y += dy * pull; force[a].z += dz * pull;
      force[b].x -= dx * pull; force[b].y -= dy * pull; force[b].z -= dz * pull;
    }
    points.forEach((p, i) => {
      if (graph.nodes[i].type === 'profile') return;
      const f = force[i];
      const length = Math.hypot(f.x, f.y, f.z);
      const scale = Math.min(1, (8 * cooling + 0.2) / (length || 1));
      p.x += f.x * scale; p.y += f.y * scale; p.z += f.z * scale;
    });
  }

  const radius = Math.max(...points.map((p) => Math.hypot(p.x, p.y, p.z))) || 1;
  return new Map(graph.nodes.map((node, i) => [node.id, { x: points[i].x / radius, y: points[i].y / radius, z: points[i].z / radius }]));
}

interface HeroGraphProps {
  graph: GraphData;
  theme: Theme;
  reducedMotion: boolean;
  onOpen: (nodeId: string | null, origin: { x: number; y: number }) => void;
}

/**
 * A slowly turning preview of the knowledge graph beside the name. Pointing at a node names it and
 * clicking opens it in the full graph. Decorative for assistive tech: the "Explore my knowledge
 * graph" button is the accessible route to the same place.
 */
export default function HeroGraph({ graph, theme, reducedMotion, onOpen }: HeroGraphProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const points = useMemo(() => layout(graph), [graph]);
  const hoverRef = useRef<string | null>(null);
  const yawRef = useRef(0.6);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const palette = GRAPH_PALETTE[theme];
    let width = 0;
    let height = 0;
    let frame = 0;
    let visible = true;
    let screen: { node: GraphNode; x: number; y: number; r: number; depth: number }[] = [];

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const radius = Math.min(width, height) * 0.46;
      const cos = Math.cos(yawRef.current);
      const sin = Math.sin(yawRef.current);
      screen = graph.nodes.map((node) => {
        const p = points.get(node.id)!;
        const x = p.x * cos + p.z * sin;
        const z = p.z * cos - p.x * sin;
        const scale = 1 / (1 - z * 0.25);
        return {
          node,
          x: width / 2 + x * radius * scale,
          y: height / 2 + p.y * radius * scale,
          r: (1.4 + node.size * 0.45) * scale,
          depth: z,
        };
      });
      const at = new Map(screen.map((item) => [item.node.id, item]));
      const hover = hoverRef.current;
      const lit = hover ? new Set([hover, ...(graph.neighbors.get(hover) ?? [])]) : null;

      ctx.lineWidth = 0.8;
      for (const edge of graph.edges) {
        const a = at.get(edge.source)!;
        const b = at.get(edge.target)!;
        const on = Boolean(hover) && (edge.source === hover || edge.target === hover);
        ctx.strokeStyle = on ? palette.linkLit[edge.kind] : palette.link[edge.kind];
        ctx.globalAlpha = on ? 0.9 : lit ? 0.08 : edge.faint ? 0.08 : 0.28;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }

      const ordered = [...screen].sort((a, b) => a.depth - b.depth);
      for (const item of ordered) {
        const { node } = item;
        ctx.globalAlpha = (lit && !lit.has(node.id) ? 0.2 : 1) * (0.55 + (item.depth + 1) * 0.22);
        ctx.fillStyle = node.focus ? palette.focus : palette.type[node.type];
        ctx.beginPath();
        ctx.arc(item.x, item.y, item.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Only the person, the focus skills and the pointed-at node are named, so nothing piles up.
      const named = screen.filter((item) => item.node.id === hover || item.node.type === 'profile' || item.node.focus);
      named.sort((a, b) => Number(b.node.id === hover) - Number(a.node.id === hover));
      ctx.font = "600 12px 'Inter Variable', Inter, system-ui, sans-serif";
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const taken: { x: number; y: number; w: number }[] = [];
      for (const item of named) {
        const text = item.node.focus ? `✦ ${item.node.label}` : item.node.label;
        const w = ctx.measureText(text).width + 12;
        const x = Math.min(width - w / 2, Math.max(w / 2, item.x));
        let y = item.y + item.r + 6;
        while (taken.some((box) => Math.abs(box.x - x) < (box.w + w) / 2 && Math.abs(box.y - y) < 20)) y += 20;
        taken.push({ x, y, w });
        ctx.globalAlpha = 1;
        ctx.fillStyle = palette.label.background;
        ctx.beginPath();
        ctx.roundRect(x - w / 2, y - 3, w, 18, 5);
        ctx.fill();
        ctx.fillStyle = item.node.focus ? palette.label.focus : palette.label.ink;
        ctx.fillText(text, x, y);
      }
      ctx.globalAlpha = 1;
    };

    const loop = () => {
      frame = 0;
      if (!visible || !width) return;
      if (!hoverRef.current) yawRef.current += 0.0016;
      draw();
      frame = requestAnimationFrame(loop);
    };
    const start = () => {
      if (!reducedMotion && !frame && visible && width) frame = requestAnimationFrame(loop);
    };

    // Hidden below 1100px (display: none), where both sizes read 0 and the loop stays stopped.
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (width) draw();
      start();
    };

    const nodeAt = (event: PointerEvent | MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      let best: string | null = null;
      let bestDistance = 14;
      for (const item of screen) {
        const d = Math.hypot(item.x - x, item.y - y) - item.r;
        if (d < bestDistance) {
          bestDistance = d;
          best = item.node.id;
        }
      }
      return best;
    };
    const point = (id: string | null) => {
      if (id === hoverRef.current) return;
      hoverRef.current = id;
      draw();
    };
    const onMove = (event: PointerEvent) => point(nodeAt(event));
    const onLeave = () => point(null);
    const onClick = (event: MouseEvent) => onOpen(nodeAt(event), { x: event.clientX, y: event.clientY });

    const sizes = new ResizeObserver(resize);
    sizes.observe(canvas);
    const sight = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      start();
    });
    sight.observe(canvas);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerleave', onLeave);
    canvas.addEventListener('click', onClick);
    resize();

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      sight.disconnect();
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerleave', onLeave);
      canvas.removeEventListener('click', onClick);
    };
  }, [graph, onOpen, points, reducedMotion, theme]);

  return <canvas ref={canvasRef} className="hero__graph" aria-hidden="true" />;
}
