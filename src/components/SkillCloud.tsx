import { motion, type Variants } from 'motion/react';
import type { MouseEvent, PointerEvent } from 'react';
import type { Skill } from '../types';
import { content, focusSkills, sortByFocus } from '../lib/content';

/**
 * The cloud shows a curated set rather than all ~70 skills: focus skills, the role's top skills,
 * and any skill used in two or more projects. Niche one-off skills stay in the graph and cards.
 */
function featuredSkillIds(skills: Skill[]): string[] {
  const projectUse = new Map<string, number>();
  for (const project of content.projects) {
    for (const id of project.skills) projectUse.set(id, (projectUse.get(id) ?? 0) + 1);
  }
  const top = new Set(content.experience.flatMap((role) => role.topSkills ?? []));
  return skills
    .filter((skill) => focusSkills.has(skill.id) || top.has(skill.id) || (projectUse.get(skill.id) ?? 0) >= 2)
    .map((skill) => skill.id);
}

/** Hover accent by skill category; anything unlisted stays mint. */
const ACCENT: Record<string, string> = {
  'GenAI & LLMs': 'violet',
  'Machine learning & data': 'violet',
  'Graphs & retrieval': 'blue',
};

/** How far a tag follows the pointer, as a share of the pointer's distance from its centre. */
const PULL = 0.08;

const cloud: Variants = {
  hidden: {},
  shown: { transition: { delayChildren: 0.1, staggerChildren: 0.03 } },
};

const rise: Variants = {
  hidden: { opacity: 0, y: 16 },
  shown: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.16, 1, 0.3, 1] } },
};

interface SkillCloudProps {
  skills: Skill[];
  reducedMotion: boolean;
  onSelect: (skillId: string, event: MouseEvent<HTMLElement>) => void;
}

/** Skill tags that lean toward the pointer; each one opens its node in the graph. */
export default function SkillCloud({ skills, reducedMotion, onSelect }: SkillCloudProps) {
  const ordered = sortByFocus(featuredSkillIds(skills)).map((id) => skills.find((skill) => skill.id === id)!);

  // The button stays put and only its face moves, so the hover can't flicker at the edges.
  const pull = (event: PointerEvent<HTMLButtonElement>) => {
    if (reducedMotion || event.pointerType !== 'mouse') return;
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty('--pull-x', `${(event.clientX - box.left - box.width / 2) * PULL}px`);
    event.currentTarget.style.setProperty('--pull-y', `${(event.clientY - box.top - box.height / 2) * PULL}px`);
  };

  const release = (event: PointerEvent<HTMLButtonElement>) => {
    event.currentTarget.style.removeProperty('--pull-x');
    event.currentTarget.style.removeProperty('--pull-y');
  };

  return (
    <motion.ul className="skill-cloud" variants={cloud}>
      {ordered.map((skill) => {
        const focus = focusSkills.has(skill.id);
        const accent = focus ? 'amber' : ACCENT[skill.category ?? ''] ?? 'mint';
        return (
          <motion.li key={skill.id} variants={rise}>
            <button
              type="button"
              className={`skill-tag skill-tag--${accent}`}
              title="Open in graph"
              onClick={(event) => onSelect(skill.id, event)}
              onPointerMove={pull}
              onPointerLeave={release}
            >
              <span className="skill-tag__face">
                {focus && <span aria-hidden="true">✦</span>}
                {skill.label}
              </span>
            </button>
          </motion.li>
        );
      })}
    </motion.ul>
  );
}
