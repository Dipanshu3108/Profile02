import { useState, type PointerEvent, type ReactNode } from 'react';

/**
 * One pointer light shared by every project card: each card gets the pointer's position relative to
 * itself, so borders near the pointer light up even on cards that aren't hovered.
 */
export default function ProjectLight({ children }: { children: ReactNode }) {
  const [lit, setLit] = useState(false);

  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return;
    setLit(true);
    for (const slot of event.currentTarget.querySelectorAll<HTMLElement>('.project-slot')) {
      const box = slot.getBoundingClientRect();
      slot.style.setProperty('--x', `${event.clientX - box.left}px`);
      slot.style.setProperty('--y', `${event.clientY - box.top}px`);
    }
  };

  return (
    <div className={`project-groups${lit ? ' is-lit' : ''}`} onPointerMove={move} onPointerLeave={() => setLit(false)}>
      {children}
    </div>
  );
}
