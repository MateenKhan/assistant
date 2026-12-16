import { syncedProjects } from '../cloud/project-sync';
import { PLATFORM_FORMAT_CONFIRMED } from '../storage/platform-format';
import { DEVICE_PROJECTS } from './device-projects';
import type { ProjectStore } from './project-store';

const SYNCED_PROJECTS = syncedProjects(DEVICE_PROJECTS);

export function projectStore(): ProjectStore {
  return PLATFORM_FORMAT_CONFIRMED ? SYNCED_PROJECTS : DEVICE_PROJECTS;
}
