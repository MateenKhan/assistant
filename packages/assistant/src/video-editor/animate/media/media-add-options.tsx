import { type ComponentType, type KeyboardEvent, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { IconButton } from '../../components/IconButton';
import { IconAdd, IconChevronLeft, IconDocument, type IconProps, IconVideo } from '../../components/icons';
import { cameraShotsLoad } from '../../packages/video-editor';
import { ensureEditorHost } from '../export/animate-film';
import { useProjects } from '../legacy/cutting-room/projects/use-projects';
import { IconFromApp } from '../legacy/cutting-room/tools/tool-icons';
import styles from '../rows/audio-rows.module.css';
import { AppShotsView } from './AppShotsView';
import { addMediaFiles, placeBinItem } from './add-media';
import own from './media.module.css';
import {
  BREADCRUMB_SEPARATOR,
  breadcrumb,
  MEDIA_MENU_START,
  type MediaMenuView,
  type MediaSource,
  mediaPills,
  openSource,
  startView,
  stepBack,
} from './media-menu';
import menu from './media-menu.module.css';
import { useAnimateMedia } from './media-store';
import { mediaViewLeft, onMediaViewRequest, wantedMediaView } from './media-view-request';
import { playSeconds } from './selected-clip';

const PICTURE_ACCEPT = 'video/*,image/*';
const MS_PER_SECOND = 1000;
const ProjectsOptions = lazy(() => import('../project/projects-options'));

const PILL_ICONS: Readonly<Record<MediaSource, (props: IconProps) => JSX.Element>> = {
  app: IconFromApp,
  device: IconVideo,
  existing: IconDocument,
};

function hostHasShots(): boolean {
  ensureEditorHost();
  return cameraShotsLoad() !== null;
}

function Problem(): JSX.Element | null {
  const problem = useAnimateMedia((state) => state.problem);
  if (!problem) return null;
  return (
    <span className={styles.note} role="alert" data-testid="animate-media-problem">
      {problem}
    </span>
  );
}

function ViewHead({ source, onBack }: Readonly<{ source: MediaSource; onBack: () => void }>): JSX.Element {
  const back = useRef<HTMLDivElement>(null);
  useEffect(() => {
    back.current?.querySelector('button')?.focus();
  }, []);
  return (
    <div ref={back} className={menu.menuHead}>
      <IconButton icon={IconChevronLeft} label="Back to the media sources" testId="animate-media-back" hitPad onClick={onBack} />
      <nav className={menu.crumbs} aria-label="Where you are" data-testid={`animate-media-view-${source}`}>
        {breadcrumb(source).map((part, index, parts) =>
          index < parts.length - 1 ? (
            <span key={part} className={menu.crumbPast}>
              {part}
              <span className={menu.crumbSeparator} aria-hidden="true">
                {BREADCRUMB_SEPARATOR}
              </span>
            </span>
          ) : (
            <span key={part} className={menu.crumbHere} aria-current="page">
              {part}
            </span>
          ),
        )}
      </nav>
    </div>
  );
}

function DeviceView(): JSX.Element {
  const input = useRef<HTMLInputElement>(null);
  const bin = useAnimateMedia((state) => state.bin);
  return (
    <>
      <input
        ref={input}
        className={own.hiddenInput}
        type="file"
        accept={PICTURE_ACCEPT}
        multiple
        data-testid="animate-media-input"
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = '';
          void addMediaFiles(files);
        }}
      />
      <div className={styles.actions}>
        <IconButton
          icon={IconAdd}
          tone="accent"
          label="Add a video or photo from this device"
          testId="animate-media-add"
          hitPad
          onClick={() => input.current?.click()}
        />
      </div>
      {bin.length > 0 && <span className={styles.heading}>Your media — drag onto the timeline or tap to add at the play line</span>}
      <div className={styles.list}>
        {bin.map((item) => (
          <div key={item.id} className={styles.item} data-testid={`animate-media-bin-${item.id}`}>
            <span className={styles.itemName}>{item.name}</span>
            <span className={styles.itemLength}>
              {item.kind === 'photo' ? 'Photo' : `${Math.round(item.durationMs / MS_PER_SECOND)} s`}
            </span>
            <IconButton
              icon={IconAdd}
              label={`Add "${item.name}" at the play line`}
              testId={`animate-media-place-${item.id}`}
              onClick={() => placeBinItem(item, playSeconds())}
            />
          </div>
        ))}
      </div>
    </>
  );
}

function ExistingView(): JSX.Element {
  const loaded = useProjects((state) => state.loaded);
  const count = useProjects((state) => state.index.projects.length);
  return (
    <>
      {loaded && count === 0 && (
        <span className={menu.empty} data-testid="animate-media-existing-empty">
          No saved projects yet.
        </span>
      )}
      <Suspense fallback={null}>
        <ProjectsOptions />
      </Suspense>
    </>
  );
}

const VIEW_BODIES: Readonly<Record<MediaSource, ComponentType>> = {
  app: AppShotsView,
  device: DeviceView,
  existing: ExistingView,
};

export default function MediaAddOptions(): JSX.Element {
  const [pills] = useState(() => mediaPills(hostHasShots()));
  const [view, setView] = useState<MediaMenuView>(() => startView(pills, wantedMediaView()));
  useEffect(
    () =>
      onMediaViewRequest((source) => {
        setView(startView(pills, source));
      }),
    [pills],
  );
  const pillRow = useRef<HTMLDivElement>(null);
  const returned = useRef(false);
  useEffect(() => {
    if (view === 'pills' && returned.current) pillRow.current?.querySelector('button')?.focus();
  }, [view]);
  const goBack = (): boolean => {
    const previous = stepBack(view);
    if (previous === null) return false;
    returned.current = true;
    if (previous === MEDIA_MENU_START) mediaViewLeft();
    setView(previous);
    return true;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Escape') return;
    if (!goBack()) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const Body = view === 'pills' ? null : VIEW_BODIES[view];
  return (
    <div className={`${styles.panel} ${menu.menu}`} data-testid="animate-media-options" data-view={view} onKeyDown={onKeyDown}>
      {view === 'pills' ? (
        <div ref={pillRow} className={menu.pills} role="group" aria-label="Add media from" data-testid="animate-media-pills">
          {pills.map((pill) => (
            <IconButton
              key={pill.source}
              icon={PILL_ICONS[pill.source]}
              tone="accent"
              label={pill.label}
              caption={pill.caption}
              testId={`animate-media-pill-${pill.source}`}
              onClick={() => setView(openSource(pill.source))}
            />
          ))}
        </div>
      ) : (
        <ViewHead source={view} onBack={() => void goBack()} />
      )}
      <Problem />
      {Body && <Body />}
    </div>
  );
}
