import { useMemo, useState } from 'react';
import { ProjectsCloudLine } from '../cloud/CloudLine';
import { IconButton } from '../host/button';
import { IconAdd, IconClose, IconDelete, IconDuplicate, IconExport, IconImport, IconRename } from '../host/icons';
import { askConfirm } from '../host/notices';
import { ShareProjectButton } from '../share/ShareButtons';
import { useTakes } from '../storage/takes';
import { IconFilmStrip } from '../ui/CuttingRoomIcons';
import { useTakeUrls } from '../ui/media-urls';
import { NameField } from '../ui/NameField';
import { secondsWords } from '../ui/words';
import { downloadProjectBundleById, FILM_BUNDLE_EXTENSION, importFilmBundle } from './film-bundle';
import styles from './projects-panel.module.css';
import { newestFirst, type ProjectMeta } from './project-record';
import { deleteProject, duplicateProject, openProject, renameProject, showProjects, startNewProject, useProjects } from './use-projects';

const TITLE = 'Projects';
const OPENED_FORMAT: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };
const FIRST_FRAME_FRAGMENT = '#t=0.1';

function askToDelete(meta: ProjectMeta): void {
  void askConfirm({
    title: `Delete the project "${meta.name}"?`,
    lines: ['Its edit is removed from this device. The videos, photos and music it used stay on the device. This cannot be undone.'],
    confirmLabel: 'Delete project',
    tone: 'danger',
  }).then((accepted) => {
    if (accepted) void deleteProject(meta.id);
  });
}

type Thumb = { readonly kind: 'picture' | 'video'; readonly url: string };

type CardProps = { readonly meta: ProjectMeta; readonly current: boolean; readonly thumb: Thumb | null; readonly openedWords: string };

function ThumbView({ thumb }: Readonly<{ thumb: Thumb | null }>): JSX.Element {
  if (!thumb) return <IconFilmStrip />;
  if (thumb.kind === 'picture') return <img src={thumb.url} alt="" />;
  return <video src={thumb.url} muted playsInline preload="metadata" aria-hidden="true" />;
}

function ProjectCard({ meta, current, thumb, openedWords }: Readonly<CardProps>): JSX.Element {
  const [renaming, setRenaming] = useState(false);
  const testId = `editor-project-${meta.id}`;
  return (
    <li className={styles.card} data-testid={testId} data-name={meta.name} data-current={current ? 'true' : 'false'}>
      <button
        type="button"
        className={styles.open}
        data-testid={`${testId}-open`}
        aria-label={`Open "${meta.name}"`}
        aria-current={current}
        onClick={() => void openProject(meta.id)}
      >
        <span className={styles.thumb} data-testid={`${testId}-thumb`} data-has-picture={thumb ? 'true' : 'false'}>
          <ThumbView thumb={thumb} />
        </span>
        <span className={styles.facts}>
          {!renaming && (
            <span className={styles.name} data-testid={`${testId}-name`}>
              {meta.name}
            </span>
          )}
          <span className={styles.dim} data-testid={`${testId}-length`}>
            {secondsWords(meta.lengthMs)}
          </span>
          <span className={styles.dim} data-testid={`${testId}-opened`}>
            {openedWords}
          </span>
        </span>
      </button>
      {renaming && (
        <span className={styles.rename}>
          <NameField
            value={meta.name}
            label="Name of the project"
            testId={`${testId}-name-field`}
            onKeep={(name) => {
              renameProject(meta.id, name);
              setRenaming(false);
            }}
            onCancel={() => setRenaming(false)}
          />
        </span>
      )}
      <span className={styles.actions}>
        <IconButton
          icon={IconRename}
          label={`Rename "${meta.name}"`}
          testId={`${testId}-rename`}
          disabled={renaming}
          onClick={() => setRenaming(true)}
        />
        <IconButton
          icon={IconExport}
          label={`Download "${meta.name}" as ${FILM_BUNDLE_EXTENSION}`}
          testId={`${testId}-download-bundle`}
          onClick={() => void downloadProjectBundleById(meta.id)}
        />
        <ShareProjectButton id={meta.id} name={meta.name} testId={`${testId}-share`} />
        <IconButton
          icon={IconDuplicate}
          label={`Duplicate "${meta.name}"`}
          testId={`${testId}-duplicate`}
          onClick={() => void duplicateProject(meta.id)}
        />
        <IconButton icon={IconDelete} label={`Delete "${meta.name}"`} testId={`${testId}-delete`} onClick={() => askToDelete(meta)} />
      </span>
    </li>
  );
}

function ProjectsList(): JSX.Element {
  const index = useProjects((state) => state.index);
  const failure = useProjects((state) => state.failure);
  const takes = useTakes((state) => state.takes);
  const projects = useMemo(() => newestFirst(index.projects), [index.projects]);
  const thumbTakes = useMemo(() => {
    const wanted = new Set(projects.flatMap((meta) => (meta.thumbTakeId ? [meta.thumbTakeId] : [])));
    return takes.filter((take) => wanted.has(take.id));
  }, [projects, takes]);
  const urls = useTakeUrls(thumbTakes);
  const takeById = useMemo(() => new Map(thumbTakes.map((take) => [take.id, take])), [thumbTakes]);
  const format = useMemo(() => new Intl.DateTimeFormat(undefined, OPENED_FORMAT), []);
  const thumbOf = (meta: ProjectMeta): Thumb | null => {
    const take = meta.thumbTakeId ? takeById.get(meta.thumbTakeId) : undefined;
    const url = take ? urls.get(take.id) : undefined;
    if (!take || !url) return null;
    if (take.thumbUrl) return { kind: 'picture', url: take.thumbUrl };
    return take.kind === 'photo' ? { kind: 'picture', url } : { kind: 'video', url: `${url}${FIRST_FRAME_FRAGMENT}` };
  };
  return (
    <>
      {failure && (
        <p className={styles.failure} role="alert" data-testid="editor-projects-failure">
          {failure}
        </p>
      )}
      <ul className={styles.list} data-testid="editor-projects-list">
        {projects.map((meta) => (
          <ProjectCard
            key={meta.id}
            meta={meta}
            current={meta.id === index.currentId}
            thumb={thumbOf(meta)}
            openedWords={`Opened ${format.format(meta.openedAt)}`}
          />
        ))}
      </ul>
    </>
  );
}

export function ProjectsPanel(): JSX.Element | null {
  const open = useProjects((state) => state.listOpen);
  if (!open) return null;
  const pickBundle = (): void => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = `${FILM_BUNDLE_EXTENSION},application/json`;
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      void importFilmBundle(file).then((ok) => {
        if (!ok) useProjects.setState({ failure: `That file is not a valid ${FILM_BUNDLE_EXTENSION} project.` });
      });
    };
    input.click();
  };
  return (
    <section className={styles.panel} data-testid="editor-projects" aria-label={TITLE}>
      <header className={styles.head}>
        <IconButton
          icon={IconClose}
          label="Back to the project you are editing"
          testId="editor-projects-close"
          onClick={() => showProjects(false)}
        />
        <span className={styles.title}>{TITLE}</span>
        <IconButton
          icon={IconImport}
          label={`Import ${FILM_BUNDLE_EXTENSION} project`}
          testId="editor-projects-import-bundle"
          onClick={pickBundle}
        />
        <IconButton icon={IconAdd} label="New project" tone="accent" testId="editor-projects-new" onClick={() => void startNewProject()} />
      </header>
      <ProjectsCloudLine />
      <ProjectsList />
    </section>
  );
}
