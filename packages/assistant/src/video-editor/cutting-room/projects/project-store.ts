import type { ProjectFacts, ProjectMeta, ProjectsIndex } from './project-record';

export type ProjectChange = { readonly name?: string; readonly openedAt?: number };

export interface ProjectStore {
  readonly list: () => Promise<ProjectsIndex>;
  readonly create: (meta: ProjectMeta, edit: unknown) => Promise<void>;
  readonly get: (id: string) => Promise<unknown>;
  readonly update: (id: string, edit: unknown, facts: ProjectFacts) => Promise<void>;
  readonly patch: (id: string, change: ProjectChange) => Promise<void>;
  readonly remove: (id: string) => Promise<void>;
}
