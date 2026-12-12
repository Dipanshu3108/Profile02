import { Component, type ReactNode } from 'react';

interface GraphErrorBoundaryProps {
  /** Shown instead of the default message when the child fails, e.g. the flat 2D graph. */
  fallback?: ReactNode;
  onUseClassic?: () => void;
  children: ReactNode;
}

interface GraphErrorBoundaryState {
  failed: boolean;
}

let webglSupport: boolean | undefined;

/**
 * True when the browser can create a WebGL2 context with the float render targets the 3D graph's bloom
 * pass needs (three.js 0.187 no longer runs on WebGL1). When this is false the graph uses the flat 2D stage.
 * Checked once, on first use.
 */
export function canRenderWebGL(): boolean {
  if (webglSupport !== undefined) return webglSupport;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    webglSupport = Boolean(gl && (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')));
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglSupport = false;
  }
  return webglSupport;
}

export function GraphUnavailable({ onUseClassic }: { onUseClassic: () => void }) {
  return (
    <div className="graph-layout graph-unavailable" role="alert">
      <div className="graph-unavailable__card">
        <h2>The knowledge graph could not load</h2>
        <p>
          Reloading the page usually fixes this. Everything in the graph is also in the Classic view.
        </p>
        <div className="graph-unavailable__actions">
          <button type="button" className="button button--primary" onClick={onUseClassic}>Switch to Classic</button>
          <button type="button" className="button button--ghost" onClick={() => window.location.reload()}>Reload page</button>
        </div>
      </div>
    </div>
  );
}

/** Catches a failed graph chunk or a failed 3D render so the rest of the site keeps working. */
export default class GraphErrorBoundary extends Component<GraphErrorBoundaryProps, GraphErrorBoundaryState> {
  state: GraphErrorBoundaryState = { failed: false };

  static getDerivedStateFromError(): GraphErrorBoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Knowledge graph failed to load', error);
  }

  render() {
    if (this.state.failed) {
      if (this.props.fallback !== undefined) return this.props.fallback;
      return <GraphUnavailable onUseClassic={this.props.onUseClassic ?? (() => undefined)} />;
    }
    return this.props.children;
  }
}
