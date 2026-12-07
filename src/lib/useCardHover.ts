import { useEffect, useRef, useState, type FocusEvent, type PointerEvent } from 'react';
import { drawPixels, drawSkillGraph, type CardSkill, type Point } from './cardCanvas';

/** Time for the pixels and graph to open, and to close again, in ms. */
const OPEN_MS = 650;
const CLOSE_MS = 300;
/** Full tilt range in degrees, corner to corner. */
const TILT = 12;

/** Offset of an element from the top of an ancestor, in layout pixels (unaffected by the 3D tilt). */
function topWithin(element: HTMLElement, ancestor: HTMLElement): number {
  let top = 0;
  for (let node: HTMLElement | null = element; node && node !== ancestor; node = node.offsetParent as HTMLElement | null) {
    top += node.offsetTop;
  }
  return top;
}

/**
 * Hover and keyboard behaviour of a project card: 3D tilt, a pixel ripple, and the skill graph.
 * Touch is ignored on purpose, so scrolling a phone never flips cards open under the finger.
 */
export function useCardHover(skills: CardSkill[], reducedMotion: boolean) {
  const [active, setActive] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const pixelsRef = useRef<HTMLCanvasElement>(null);
  const graphRef = useRef<HTMLCanvasElement>(null);
  const motion = useRef<{ progress: number; from: Point; pointer: Point | null }>({ progress: 0, from: { x: 0, y: 0 }, pointer: null });

  useEffect(() => {
    const state = motion.current;
    const card = cardRef.current;
    const pixels = pixelsRef.current;
    const graph = graphRef.current;
    if (!card || !pixels || !graph || (!active && state.progress === 0)) return;

    let frame = 0;
    let last = 0;
    const tick = (time: number) => {
      const step = last ? Math.min(50, time - last) : 16;
      last = time;
      state.progress = reducedMotion
        ? Number(active)
        : Math.max(0, Math.min(1, state.progress + (active ? step / OPEN_MS : -step / CLOSE_MS)));
      const now = { progress: state.progress, time, still: reducedMotion };
      drawPixels(pixels, state.from, now);

      // The graph takes the room between the title and the card's action line.
      const title = card.querySelector<HTMLElement>('h3');
      const action = card.querySelector<HTMLElement>('.project-card__action, .project-card__links');
      if (title && action) {
        drawSkillGraph(graph, skills, {
          top: topWithin(title, card) + title.offsetHeight + 8,
          bottom: topWithin(action, card) - 8,
          pointer: state.pointer,
        }, now);
      }

      // Keep going while open (unless motion is reduced), and while closing until nothing is left.
      if (active ? !reducedMotion : state.progress > 0) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, reducedMotion, skills]);

  const pointIn = (event: PointerEvent<HTMLElement>): Point & { width: number; height: number } => {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top, width: box.width, height: box.height };
  };

  const close = () => {
    motion.current.pointer = null;
    cardRef.current?.style.removeProperty('--rx');
    cardRef.current?.style.removeProperty('--ry');
    setActive(false);
  };

  return {
    active,
    cardRef,
    pixelsRef,
    graphRef,
    /** For the still wrapper around the card, so the tilt can't move the hover target. */
    handlers: {
      onPointerEnter: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType === 'touch') return;
        motion.current.from = pointIn(event);
        setActive(true);
      },
      onPointerMove: (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType === 'touch') return;
        const at = pointIn(event);
        motion.current.pointer = at;
        if (event.pointerType !== 'mouse' || reducedMotion) return;
        cardRef.current?.style.setProperty('--rx', `${(0.5 - at.y / at.height) * TILT}deg`);
        cardRef.current?.style.setProperty('--ry', `${(at.x / at.width - 0.5) * TILT}deg`);
      },
      onPointerLeave: close,
      onFocus: (event: FocusEvent<HTMLElement>) => {
        // Keyboard focus only: a tap or click also focuses, and should not open the graph.
        if (!event.target.matches(':focus-visible')) return;
        const card = cardRef.current;
        if (card) motion.current.from = { x: card.clientWidth / 2, y: card.clientHeight / 2 };
        setActive(true);
      },
      onBlur: close,
    },
  };
}
