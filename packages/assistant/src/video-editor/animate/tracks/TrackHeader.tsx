import { type ReactNode, useCallback, useRef, useState } from 'react';
import { hueColour, hueStyle } from '../../components/icon-hue';
import { IconPlus, IconVisible } from '../../components/icons';
import { IconHidden, IconLocked, IconUnlocked } from '../../components/panel-icons';
import { laneHue } from '../../packages/video-editor/tool-hues';
import laneStyles from '../Animate.module.css';
import { playSeconds } from '../animate-store';
import { IconMuted, IconSound } from '../legacy/cutting-room/ui/icons';
import { laneEventActions } from '../zelva-lane';
import { TrackMenu, type TrackMenuItem } from './TrackMenu';
import { useTrackScope } from './track-scope';
import { dropFiles, removeTrackRow, runOwnAction, TRACK_SOURCES } from './track-sources';
import { addTrackBelow, toggleTrackHidden, toggleTrackLocked, toggleTrackMuted, type TrackKind, useTracks } from './track-store';

function picked(input: HTMLInputElement): File[] {
  const files = [...(input.files ?? [])];
  input.value = '';
  return files;
}

function menuItems(kind: TrackKind, trackId: string, upload: (() => void) | null, removable: boolean): readonly TrackMenuItem[] {
  const own = TRACK_SOURCES[kind].own;
  return [
    ...(own ? [{ id: 'own', label: own.label, run: () => runOwnAction(kind, trackId) }] : []),
    ...laneEventActions(kind),
    ...(upload ? [{ id: 'upload', label: 'Upload…', run: upload }] : []),
    { id: 'below', label: 'Add a track below', run: () => void addTrackBelow(kind, trackId) },
    ...(removable ? [{ id: 'remove', label: 'Remove this track', run: () => removeTrackRow(kind, trackId) }] : []),
  ];
}

function trackDisplayName(kind: TrackKind, label: string, index: number): string {
  if (kind === 'video') return `V${index + 1}`;
  if (kind === 'audio') return `A${index + 1}`;
  return index === 0 ? label : `${label} ${index + 1}`;
}

export function TrackHeader({
  kind,
  trackId,
  index,
  children,
}: Readonly<{
  kind: TrackKind;
  trackId: string;
  index: number;
  children?: ReactNode;
}>): JSX.Element {
  const source = TRACK_SOURCES[kind];
  const button = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const removable = useTracks((state) => state.order[kind].length > 1);
  const locked = useTracks((state) => Boolean(state.locked?.[trackId]));
  const muted = useTracks((state) => Boolean(state.muted?.[trackId]));
  const hidden = useTracks((state) => Boolean(state.hidden?.[trackId]));
  const close = useCallback(() => setOpen(false), []);
  const name = trackDisplayName(kind, source.label, index);
  const testId = index === 0 ? `animate-lane-add-${kind}` : `animate-lane-add-${trackId}`;
  const upload = source.accept === null ? null : () => input.current?.click();
  return (
    <div className={laneStyles.laneHeader}>
      <span>{name}</span>
      <span className={laneStyles.laneTools} style={hueStyle(laneHue(kind))}>
        <button
          ref={button}
          type="button"
          className={laneStyles.laneAdd}
          aria-label={`Add to ${name}`}
          aria-haspopup="menu"
          aria-expanded={open}
          data-testid={testId}
          onClick={() => setOpen((was) => !was)}
        >
          <IconPlus style={hueColour(laneHue(kind))} />
        </button>
        <button
          type="button"
          className={laneStyles.laneAdd}
          aria-label={locked ? `Unlock ${name}` : `Lock ${name}`}
          aria-pressed={locked}
          data-testid={`${testId}-lock`}
          onClick={() => toggleTrackLocked(trackId)}
        >
          {locked ? <IconLocked size={12} /> : <IconUnlocked size={12} />}
        </button>
        {kind === 'video' && (
          <button
            type="button"
            className={laneStyles.laneAdd}
            aria-label={hidden ? `Show ${name}` : `Hide ${name}`}
            aria-pressed={hidden}
            data-testid={`${testId}-hide`}
            onClick={() => toggleTrackHidden(trackId)}
          >
            {hidden ? <IconHidden size={12} /> : <IconVisible size={12} />}
          </button>
        )}
        {kind === 'audio' && (
          <button
            type="button"
            className={laneStyles.laneAdd}
            aria-label={muted ? `Unmute ${name}` : `Mute ${name}`}
            aria-pressed={muted}
            data-testid={`${testId}-mute`}
            onClick={() => toggleTrackMuted(trackId)}
          >
            {muted ? <IconMuted size={12} /> : <IconSound size={12} />}
          </button>
        )}
        {children}
      </span>
      {source.accept !== null && (
        <input
          ref={input}
          type="file"
          hidden
          multiple
          accept={source.accept}
          data-testid={`${testId}-input`}
          onChange={(event) => void dropFiles(kind, trackId, picked(event.target), playSeconds())}
        />
      )}
      {open && button.current && (
        <TrackMenu anchor={button.current} items={menuItems(kind, trackId, upload, removable)} testId={`${testId}-menu`} onClose={close} />
      )}
    </div>
  );
}

export function ScopedTrackHeader({ label, children }: Readonly<{ label: string; children?: ReactNode }>): JSX.Element {
  const scope = useTrackScope();
  if (!scope)
    return (
      <div className={laneStyles.laneHeader}>
        <span>{label}</span>
        {children}
      </div>
    );
  return (
    <TrackHeader kind={scope.kind} trackId={scope.trackId} index={scope.index}>
      {children}
    </TrackHeader>
  );
}
