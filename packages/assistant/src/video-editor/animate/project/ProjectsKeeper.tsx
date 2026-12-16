import { prepareAnimateProjects, useAnimateProjects } from './animate-projects';

prepareAnimateProjects();

export default function ProjectsKeeper(): null {
  useAnimateProjects();
  return null;
}
