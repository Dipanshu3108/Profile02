import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type MutableRefObject } from 'react';
import ForceGraph2D, { type ForceGraphMethods, type LinkObject, type NodeObject } from 'react-force-graph-2d';
import { ThinkingOrb } from 'thinking-orbs';
import type { EdgeKind, GraphData, GraphNode, NodeType } from '../lib/graph';
import type { Theme } from '../lib/theme';
import type { VisibleTypes } from './FilterChips';
import { GRAPH_PALETTE } from './graphColors';
import { LINK_DISTANCE } from './Graph3D';

/**
 * The flat version of the knowledge graph. It draws on a plain 2D canvas, so it works where WebGL does not:
 * the 3D graph falls back to this stage when WebGL is missing or fails. It uses the same data, forces,
 * filters, selection and keyboard handling as Graph3D.
 */

type GNode = NodeObject<GraphNode>;
type GLink = LinkObject<GraphNode, { kind: EdgeKind; id: string; faint: boolean }>;
type FG = ForceGraphMethods<GNode, GLink>;

interface Graph2DProps {
  graph: GraphData;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  visibleTypes: VisibleTypes;
  reducedMotion: boolean;
  resetSignal: number;
  theme: Theme;
}

const TAU = Math.PI * 2;
const FONT = 'Inter, system-ui, sans-serif';
/** Space kept clear around the graph when fitting: the toolbar above, the hint below, the edges on the sides. */
const FIT_PAD = 60;
const FIT_TOP = 150;
const FIT_BOTTOM = 60;
/** The info card's width on desktop, as CSS lays it out (min(420px, 34vw)). Below 760px it is a bottom sheet. */
const DESKTOP_MIN_WIDTH = 760;
/** Zoom used when a node is selected. */
const SELECT_ZOOM = 2.6;
/** Skill and certification labels appear only on hover or selection, to keep the canvas calm. */
const hoverOnlyLabel = (node: GraphNode) => (node.type === 'skill' || node.type === 'certification') && !node.focus;
/** Minor labels appear once zoomed in this far (scale = canvas pixels per graph unit). */
const MINOR_LABEL_SCALE = 1.4;
const MAJOR_TYPES: NodeType[] = ['profile', 'experience', 'education', 'project', 'contact'];

function idOf(end: GLink['source']): string {
  return typeof end === 'object' && end !== null ? String((end as GNode).id) : String(end);
}

/** Radius in graph units. The same value sets the hit area through nodeVal (see nodeRelSize). */
function radiusOf(node: GraphNode): number {
  return Math.max(2.5, node.size * 0.6);
}

export default function Graph2D({ graph, selectedId, onSelect, visibleTypes, reducedMotion, resetSignal, theme }: Graph2DProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const fgRef = useRef<FG | undefined>(undefined);
  const [api, setApi] = useState<FG | null>(null);
  const attach = useCallback((instance: FG | null) => {
    fgRef.current = instance ?? undefined;
    setApi(instance);
  }, []);
  const palette = GRAPH_PALETTE[theme];
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [cursorId, setCursorId] = useState<string | null>(null);
  const [settling, setSettling] = useState(true);
  const [announcement, setAnnouncement] = useState('');
  // Fit the whole graph once the first layout settles (unless a node is already selected).
  const fittedRef = useRef(false);
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;

  // The simulation mutates node positions, so it gets its own copies of the data.
  const data = useMemo(() => ({
    nodes: graph.nodes.map((node) => ({ ...node })) as GNode[],
    links: graph.edges.map((edge) => ({ ...edge })) as GLink[],
  }), [graph]);

  const isTypeVisible = useCallback(
    (type: NodeType) => {
      if (type === 'profile' || type === 'contact') return true;
      if (type === 'course') return visibleTypes.education;
      return visibleTypes[type];
    },
    [visibleTypes],
  );

  const activeId = hoverId ?? cursorId ?? selectedId;
  const lit = useMemo(() => {
    if (!activeId) return null;
    return new Set([activeId, ...(graph.neighbors.get(activeId) ?? [])]);
  }, [activeId, graph]);

  const linkLit = useCallback((link: GLink) => {
    if (!lit || !activeId) return false;
    const s = idOf(link.source);
    const t = idOf(link.target);
    return (s === activeId || t === activeId) && lit.has(s) && lit.has(t);
  }, [activeId, lit]);

  // Resize with the container.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setSize({ width: Math.round(rect.width), height: Math.round(rect.height) });
    const observer = new ResizeObserver(([entry]) => {
      setSize({ width: Math.round(entry.contentRect.width), height: Math.round(entry.contentRect.height) });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const ready = size.width > 0;
  const desktop = size.width >= DESKTOP_MIN_WIDTH;
  const cardWidth = desktop ? Math.min(420, 0.34 * window.innerWidth) : 0;

  // Forces match Graph3D's tuning, so the flat layout keeps the same clustering.
  useEffect(() => {
    const fg = api;
    if (!fg) return;
    /* eslint-disable @typescript-eslint/no-explicit-any */
    (fg.d3Force('charge') as any)
      ?.strength((node: GNode) => (node.type === 'skill' ? -45 : node.type === 'profile' ? -400 : -220))
      .distanceMax(260);
    const degree = (end: GLink['source']) => graph.neighbors.get(idOf(end))?.size ?? 1;
    (fg.d3Force('link') as any)
      ?.distance((link: GLink) => LINK_DISTANCE[link.kind])
      .strength((link: GLink) => (link.faint ? 0.35 : 1) / Math.min(degree(link.source), degree(link.target)));
    /* eslint-enable @typescript-eslint/no-explicit-any */
    fg.d3ReheatSimulation();
  }, [api, graph]);

  // Fit the visible graph into the area not covered by the info card. Read through a ref so the effects
  // below don't re-run when a filter or the size changes.
  const fitAll = (ms: number) => {
    const fg = fgRef.current;
    if (!fg || !ready) return;
    const points = data.nodes.filter(
      (node) => isTypeVisible(node.type) && (node.type !== 'skill' || node.connections > 1) && Number.isFinite(node.x) && Number.isFinite(node.y),
    );
    if (points.length === 0) return;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const node of points) {
      minX = Math.min(minX, node.x ?? 0);
      maxX = Math.max(maxX, node.x ?? 0);
      minY = Math.min(minY, node.y ?? 0);
      maxY = Math.max(maxY, node.y ?? 0);
    }
    const usableWidth = Math.max(120, size.width - cardWidth - 2 * FIT_PAD);
    const usableHeight = Math.max(120, size.height - FIT_TOP - FIT_BOTTOM);
    const k = Math.min(usableWidth / Math.max(maxX - minX, 40), usableHeight / Math.max(maxY - minY, 40), 4);
    // On desktop the card covers the right side, so the graph's centre is nudged right to sit in the open area.
    const shift = cardWidth / 2 / k;
    fg.centerAt((minX + maxX) / 2 + shift, (minY + maxY) / 2, ms);
    fg.zoom(k, ms);
  };
  const fitRef = useRef(fitAll);
  fitRef.current = fitAll;

  // Reset: fit the whole graph again. Clearing filters and selection is done by GraphView.
  useEffect(() => {
    if (!resetSignal) return;
    setCursorId(null);
    fitRef.current(reducedMotion ? 0 : 600);
    // Only a new reset signal should refit: filter changes must not, so this effect ignores the other inputs.
  }, [resetSignal]);

  // Fly to the selected node, then frame it: nearby nodes stay in view and it sits in the open area beside the card.
  useEffect(() => {
    if (!api || !selectedId) return;
    let attempts = 0;
    let timer = 0;
    const fly = () => {
      const node = data.nodes.find((item) => item.id === selectedId);
      if (!node) return;
      if (!Number.isFinite(node.x) && attempts < 10) {
        attempts += 1;
        timer = window.setTimeout(fly, 250);
        return;
      }
      const fg = fgRef.current;
      if (!fg) return;
      const ms = reducedMotion ? 0 : 700;
      const shift = cardWidth / 2 / SELECT_ZOOM;
      fg.centerAt((node.x ?? 0) + shift, node.y ?? 0, ms);
      fg.zoom(SELECT_ZOOM, ms);
    };
    timer = window.setTimeout(fly, fittedRef.current ? 0 : 600);
    return () => window.clearTimeout(timer);
  }, [api, data, selectedId, reducedMotion, cardWidth]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const anchor = selectedId ?? 'profile';
    const ring = [...(graph.neighbors.get(anchor) ?? [])]
      .map((id) => graph.nodeById.get(id))
      .filter((node): node is GraphNode => Boolean(node && isTypeVisible(node.type)));
    if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      if (ring.length === 0) return;
      const index = ring.findIndex((node) => node.id === cursorId);
      const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
      const next = ring[(index + step + ring.length) % ring.length] ?? ring[0];
      setCursorId(next.id);
      setAnnouncement(`${next.fullLabel}, ${next.type}. Press Enter to open.`);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      const target = cursorId ?? anchor;
      onSelect(target);
      setCursorId(null);
      setAnnouncement(`Opened ${graph.nodeById.get(target)?.fullLabel ?? target}.`);
    } else if (event.key === 'Escape') {
      setCursorId(null);
      onSelect(null);
      setAnnouncement('Selection cleared.');
    }
  };

  const alphaHex = Math.round(palette.linkOpacity * 255).toString(16).padStart(2, '0');

  const shouldLabel = (node: GNode, on: boolean, active: boolean, scale: number) => {
    if (active) return true;
    if (!on) return false;
    if (lit?.has(node.id)) return true;
    if (hoverOnlyLabel(node)) return false;
    if (node.focus || MAJOR_TYPES.includes(node.type)) return scale >= 0.4;
    return scale >= MINOR_LABEL_SCALE;
  };

  // Drawn each frame by the library, so it reads the current hover, selection and theme.
  const paintNode = (node: GNode, ctx: CanvasRenderingContext2D, scale: number) => {
    const x = node.x ?? 0;
    const y = node.y ?? 0;
    const r = radiusOf(node);
    const on = !lit || lit.has(node.id);
    const active = node.id === activeId;
    const color = node.focus ? palette.focus : palette.type[node.type];

    ctx.save();
    ctx.globalAlpha = on ? (node.generic ? 0.55 : 1) : 0.12;

    if (node.type === 'profile') {
      ctx.beginPath();
      ctx.arc(x, y, r * 1.55, 0, TAU);
      ctx.strokeStyle = palette.ring;
      ctx.lineWidth = 1.2 / scale;
      ctx.stroke();
    }
    if (node.focus) {
      ctx.beginPath();
      ctx.arc(x, y, r * 1.9, 0, TAU);
      ctx.strokeStyle = palette.focus;
      ctx.lineWidth = 1 / scale;
      ctx.stroke();
    }
    if (node.poc) {
      ctx.beginPath();
      ctx.arc(x, y, r * 1.6, 0, TAU);
      ctx.setLineDash([2 / scale, 2 / scale]);
      ctx.strokeStyle = color;
      ctx.lineWidth = 1 / scale;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.fillStyle = color;
    ctx.fill();

    if (active) {
      ctx.beginPath();
      ctx.arc(x, y, r * 1.35, 0, TAU);
      ctx.strokeStyle = palette.ring;
      ctx.lineWidth = 1.5 / scale;
      ctx.stroke();
    }

    if (shouldLabel(node, on, active, scale)) {
      // Labels are sized in screen pixels (about 12px) whatever the zoom.
      const fontSize = 12 / scale;
      const text = node.label;
      ctx.font = `${fontSize}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const width = ctx.measureText(text).width;
      const top = y + r + 2 / scale;
      ctx.fillStyle = palette.label.background;
      ctx.fillRect(x - width / 2 - 3 / scale, top, width + 6 / scale, fontSize + 4 / scale);
      ctx.fillStyle = node.focus ? palette.label.focus : palette.label.ink;
      ctx.fillText(text, x, top + 2 / scale);
    }
    ctx.restore();
  };

  return (
    <div
      ref={wrapRef}
      className="graph2d"
      tabIndex={0}
      role="application"
      aria-roledescription="knowledge graph"
      aria-label="Knowledge graph. Use arrow keys to move between connected nodes, Enter to open, Escape to clear."
      onKeyDown={onKeyDown}
      onBlur={() => setCursorId(null)}
    >
      {ready && (
        <ForceGraph2D<GraphNode, { kind: EdgeKind; id: string; faint: boolean }>
          ref={attach as unknown as MutableRefObject<ForceGraphMethods<GNode, GLink> | undefined>}
          width={size.width}
          height={size.height}
          graphData={data}
          backgroundColor={palette.background}
          nodeId="id"
          nodeLabel={() => ''}
          nodeRelSize={1}
          nodeVal={(node) => radiusOf(node as GNode) ** 2}
          nodeCanvasObjectMode={() => 'replace'}
          nodeCanvasObject={(node, ctx, scale) => paintNode(node as GNode, ctx, scale)}
          nodeVisibility={(node) => isTypeVisible((node as GNode).type)}
          linkVisibility={(link) => {
            const s = graph.nodeById.get(idOf((link as GLink).source));
            const t = graph.nodeById.get(idOf((link as GLink).target));
            return Boolean(s && t && isTypeVisible(s.type) && isTypeVisible(t.type));
          }}
          linkColor={(link) => {
            const l = link as GLink;
            if (linkLit(l)) return palette.linkLit[l.kind];
            if (lit) return palette.linkDim;
            return (l.faint ? palette.linkFaint : palette.link[l.kind]) + alphaHex;
          }}
          linkWidth={(link) => (linkLit(link as GLink) ? 1.6 : 0.8)}
          linkDirectionalParticles={(link) => {
            if (reducedMotion) return 0;
            if (linkLit(link as GLink)) return 3;
            return lit || (link as GLink).faint ? 0 : 1;
          }}
          linkDirectionalParticleWidth={2}
          linkDirectionalParticleColor={(link) => (linkLit(link as GLink) ? palette.particleLit : palette.linkLit[(link as GLink).kind])}
          warmupTicks={reducedMotion ? 300 : 30}
          cooldownTime={reducedMotion ? 0 : 4000}
          d3VelocityDecay={0.55}
          onNodeHover={(node) => setHoverId(node ? String(node.id) : null)}
          onNodeClick={(node) => onSelect(String(node.id))}
          onBackgroundClick={() => onSelect(null)}
          onEngineStop={() => {
            setSettling(false);
            if (fittedRef.current) return;
            fittedRef.current = true;
            // A node picked before the layout settled is framed by the selection effect instead.
            if (!selectedRef.current) fitRef.current(reducedMotion ? 0 : 600);
          }}
          onNodeDragEnd={(node) => {
            // Nodes are free: a dropped node is not left pinned.
            node.fx = undefined;
            node.fy = undefined;
          }}
          enableNodeDrag
        />
      )}
      {settling && (
        <div className="graph3d__loading">
          <ThinkingOrb state="connecting" size={64} theme="auto" />
        </div>
      )}
      <p className="sr-only" aria-live="polite">{announcement}</p>
      {cursorId && (
        <div className="graph3d__cursor" aria-hidden="true">
          {graph.nodeById.get(cursorId)?.fullLabel} <kbd>Enter</kbd>
        </div>
      )}
    </div>
  );
}
