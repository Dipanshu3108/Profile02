import { useMemo, type MouseEvent } from 'react';
import { ThinkingOrb } from 'thinking-orbs';
import type { Course, Project, Skill } from '../types';
import type { Theme } from '../lib/theme';
import { projectGroup, projectKindLabel, type ProjectGroup } from '../lib/projects';
import { focusSkills, sortByFocus } from '../lib/content';
import { useCardHover } from '../lib/useCardHover';
import SkillChips from './SkillChips';
import { ExternalIcon, GraphIcon } from './icons';

interface ProjectCardProps {
  project: Project;
  skills: Skill[];
  course?: Course;
  onOpenInGraph: (id: string, origin: { x: number; y: number }) => void;
  /** Freezes the "working" orb beside Explore in graph. */
  reducedMotion: boolean;
  theme: Theme;
}

/** The orb is a canvas, so it can't read CSS: these match each group's colour (tokens.css). */
const ORB_INK: Record<Theme, Record<ProjectGroup, string>> = {
  dark: { work: '#6ea8ff', personal: '#ff9d7a', academic: '#b79cff' },
  light: { work: '#3c66a6', personal: '#a8492a', academic: '#6a51a8' },
};

export default function ProjectCard({ project, skills, course, onOpenInGraph, reducedMotion, theme }: ProjectCardProps) {
  const primaryUrl = project.githubUrl ?? project.pdfUrl;
  const primaryLabel = project.githubUrl ? 'Open GitHub' : 'Open PDF';
  const hasBothLinks = Boolean(project.githubUrl && project.pdfUrl);
  const group = projectGroup(project);
  // Up to six skills, focus first, drawn as the card's own graph on hover.
  const graphSkills = useMemo(() => sortByFocus(project.skills).slice(0, 6).flatMap((id) => {
    const skill = skills.find((item) => item.id === id);
    return skill ? [{ label: skill.label, focus: focusSkills.has(id) }] : [];
  }), [project.skills, skills]);
  const { active, cardRef, pixelsRef, graphRef, handlers } = useCardHover(graphSkills, reducedMotion);

  const openGraph = (event: MouseEvent<HTMLButtonElement>) => {
    onOpenInGraph(project.id, { x: event.clientX, y: event.clientY });
  };

  const exploreLabel = (
    <>
      <ThinkingOrb className="project-card__orb" state="working" size={64} theme={theme} color={ORB_INK[theme][group]} paused={reducedMotion} aria-hidden="true" />
       Explore in graph
    </>
  );

  return (
    <div className={`project-slot project-slot--${group}${project.kind === 'poc' ? ' project-slot--poc' : ''}${active ? ' is-active' : ''}`} {...handlers}>
      <article className="project-card" ref={cardRef}>
        <span className="project-card__layer" aria-hidden="true">
          <canvas className="project-card__pixels" ref={pixelsRef} />
          <span className="project-card__spot" />
        </span>
        {primaryUrl ? (
          <a
            className="project-card__hit"
            href={primaryUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${project.title}: ${primaryLabel} (opens in a new tab)`}
          />
        ) : (
          <button
            type="button"
            className="project-card__hit"
            aria-label={`${project.title}: explore in the knowledge graph`}
            onClick={openGraph}
          />
        )}
        <div className="project-card__top">
          <span className="mono">{[course?.code, project.team].filter(Boolean).join(', ') || projectKindLabel(project)}</span>
          <span className="project-card__icon" aria-hidden="true">{primaryUrl ? <ExternalIcon /> : <GraphIcon />}</span>
        </div>
        <h3>{project.title}</h3>
        <p className="project-card__summary">{project.summary}</p>
        <div className="project-card__footer">
          <SkillChips ids={project.skills} skills={skills} limit={4} />
          {primaryUrl ? (
            <span className="project-card__actions">
              {/* Its own button above the card-wide link, which opens GitHub or the PDF. */}
              <button type="button" className="project-card__action project-card__explore" onClick={openGraph}>
                {exploreLabel}
              </button>
              {hasBothLinks ? (
                <span className="project-card__links">
                  <a href={project.githubUrl} target="_blank" rel="noopener noreferrer">GitHub <ExternalIcon /></a>
                  <a href={project.pdfUrl} target="_blank" rel="noopener noreferrer">PDF <ExternalIcon /></a>
                </span>
              ) : (
                <span className="project-card__action">{primaryLabel} <ExternalIcon /></span>
              )}
            </span>
          ) : (
            <span className="project-card__action">{exploreLabel}</span>
          )}
        </div>
        <canvas className="project-card__graph" ref={graphRef} aria-hidden="true" />
      </article>
    </div>
  );
}
