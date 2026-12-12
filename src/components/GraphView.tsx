import { useEffect, useRef, useState } from 'react';
import type { Content } from '../types';
import type { GraphData } from '../lib/graph';
import type { Theme } from '../lib/theme';
import FilterChips, { type FilterType, type VisibleTypes } from './FilterChips';
import Graph2D from './Graph2D';
import Graph3D from './Graph3D';
import GraphErrorBoundary, { canRenderWebGL } from './GraphErrorBoundary';
import GraphList from './GraphList';
import InfoCard from './InfoCard';

/** Errors that come from the WebGL stack rather than the page. Thrown in the render loop, outside React. */
const WEBGL_ERROR = /webgl|shader|framebuffer/i;

const allVisible: VisibleTypes = {
  experience: true,
  education: true,
  project: true,
  skill: true,
  certification: true,
};

interface GraphViewProps {
  content: Content;
  graph: GraphData;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  reducedMotion: boolean;
  theme: Theme;
}

export default function GraphView({ content, graph, selectedId, onSelect, reducedMotion, theme }: GraphViewProps) {
  const [visibleTypes, setVisibleTypes] = useState<VisibleTypes>(allVisible);
  const [resetSignal, setResetSignal] = useState(0);
  // Without WebGL the flat 2D stage is used from the start; a WebGL failure later moves to it too.
  const [flat, setFlat] = useState(() => !canRenderWebGL());
  const stageRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const useFlat = () => setFlat(true);
    // Context creation failures and lost contexts fire on the canvas, which does not bubble: listen in the capture phase.
    stage?.addEventListener('webglcontextcreationerror', useFlat, true);
    stage?.addEventListener('webglcontextlost', useFlat, true);
    const onError = (event: ErrorEvent) => {
      if (WEBGL_ERROR.test(event.message ?? '') || WEBGL_ERROR.test(String(event.error ?? ''))) useFlat();
    };
    window.addEventListener('error', onError);
    return () => {
      stage?.removeEventListener('webglcontextcreationerror', useFlat, true);
      stage?.removeEventListener('webglcontextlost', useFlat, true);
      window.removeEventListener('error', onError);
    };
  }, []);

  useEffect(() => {
    if (!selectedId) return;
    const node = graph.nodeById.get(selectedId);
    const filterType = node?.type === 'course' ? 'education' : node?.type;
    const hidden = node && filterType !== 'profile' && filterType !== 'contact' && !visibleTypes[filterType as FilterType];
    if (!node || hidden) onSelect(null);
  }, [graph, onSelect, selectedId, visibleTypes]);

  const toggleType = (type: FilterType) => {
    setVisibleTypes((current) => ({ ...current, [type]: !current[type] }));
  };

  const reset = () => {
    setVisibleTypes(allVisible);
    setResetSignal((value) => value + 1);
    onSelect(null);
  };

  return (
    <div className="graph-layout">
      <section className="graph-stage" aria-label="Knowledge graph" ref={stageRef}>
        {flat ? (
          <Graph2D
            graph={graph}
            selectedId={selectedId}
            onSelect={onSelect}
            visibleTypes={visibleTypes}
            reducedMotion={reducedMotion}
            resetSignal={resetSignal}
            theme={theme}
          />
        ) : (
          <GraphErrorBoundary
            fallback={(
              <Graph2D
                graph={graph}
                selectedId={selectedId}
                onSelect={onSelect}
                visibleTypes={visibleTypes}
                reducedMotion={reducedMotion}
                resetSignal={resetSignal}
                theme={theme}
              />
            )}
          >
            <Graph3D
              graph={graph}
              selectedId={selectedId}
              onSelect={onSelect}
              visibleTypes={visibleTypes}
              reducedMotion={reducedMotion}
              resetSignal={resetSignal}
              theme={theme}
            />
          </GraphErrorBoundary>
        )}
        <div className="graph-toolbar">
          <FilterChips value={visibleTypes} onChange={toggleType} theme={theme} />
          <div className="graph-toolbar__actions">
            <button type="button" className="graph-tool" onClick={reset}>Reset view</button>
          </div>
        </div>
        {flat ? (
          <p className="graph-hint" aria-hidden="true">Drag to pan, scroll or pinch to zoom, tap a node</p>
        ) : (
          <p className="graph-hint" aria-hidden="true">Drag to orbit, <span className="hint-fine">scroll to zoom, click</span><span className="hint-coarse">pinch to zoom, tap</span> a node</p>
        )}
        {/* Text alternative for screen readers, kept out of the Tab order; keyboard users have arrow-key navigation in the canvas. */}
        <div className="graph-list-a11y">
          <GraphList graph={graph} visibleTypes={visibleTypes} onJump={onSelect} />
        </div>
      </section>
      <InfoCard content={content} graph={graph} nodeId={selectedId} onJump={onSelect} onClear={() => onSelect(null)} />
    </div>
  );
}
