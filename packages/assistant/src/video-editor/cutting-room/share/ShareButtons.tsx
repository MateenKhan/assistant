import { IconButton } from '../host/button';
import { IconShare } from '../host/icons';
import { useProjects } from '../projects/use-projects';
import { useHasShare } from './has-share';
import { shareProject, useProjectSharing } from './share-project';

export function shareLabel(name: string): string {
  return `Share "${name}": choose whether people with the link can view or edit`;
}

export function ShareProjectButton({ id, name, testId }: Readonly<{ id: string; name: string; testId: string }>): JSX.Element | null {
  const busy = useProjectSharing((state) => state.busy);
  const shown = useHasShare();
  if (!shown) return null;
  return <IconButton icon={IconShare} label={shareLabel(name)} testId={testId} disabled={busy} onClick={() => void shareProject(id, name)} />;
}

export function ShareCurrentButton(): JSX.Element | null {
  const current = useProjects((state) => (state.loaded ? (state.index.projects.find((meta) => meta.id === state.index.currentId) ?? null) : null));
  if (!current) return null;
  return <ShareProjectButton id={current.id} name={current.name} testId="editor-share" />;
}
