import type { Project } from '../types';

/** A personal project: built outside both a role and a degree. */
export function isPersonal(project: Project): boolean {
  return !project.experienceId && !project.educationId;
}

/** Which of the three groups a project belongs to; each has its own card colour. */
export type ProjectGroup = 'work' | 'personal' | 'academic';

export function projectGroup(project: Project): ProjectGroup {
  if (project.experienceId) return 'work';
  return isPersonal(project) ? 'personal' : 'academic';
}

export function projectKindLabel(project: Project): string {
  if (project.kind === 'poc') return 'Proof of concept';
  if (project.experienceId) return 'Work project';
  return isPersonal(project) ? 'Personal project' : 'Academic project';
}
