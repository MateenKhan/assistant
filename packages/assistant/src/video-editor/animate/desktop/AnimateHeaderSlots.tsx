import { IconButton } from '../../components/IconButton';
import { IconChevronDown, IconChevronRight } from '../../components/EditorIcons';
import { IconRedo, IconUndo } from '../../components/PanelIcons';
import { ToggleChip, ToggleRow } from '../../components/ToggleChip';
import styles from '../animate-view.module.css';
import { redoAnimate, undoAnimate } from '../animate-history';
import { patchAnimate, useAnimate } from '../animate-store';
import { animateSurface } from '../animate-surface';
import { AnimateExportButton } from '../export/AnimateExportButton';

export function AnimateHistorySlot(): JSX.Element {
  const workspace = useAnimate((state) => state.workspace);
  const deskOrder = useAnimate((state) => state.deskOrder);
  const deskStack = useAnimate((state) => state.deskStack);
  const phoneStack = useAnimate((state) => state.phoneStack);
  const hasScene = animateSurface().scene;
  return (
    <div className={styles.headerSlot} data-testid="animate-history">
      <IconButton icon={IconUndo} label="Undo (Ctrl+Z)" testId="animate-undo" onClick={undoAnimate} />
      <IconButton icon={IconRedo} label="Redo (Ctrl+Shift+Z)" testId="animate-redo" onClick={redoAnimate} />
      <IconButton
        icon={IconChevronRight}
        label="Swap tools left/right"
        testId="animate-restack-columns"
        pressed={deskOrder === 'right-tools'}
        onClick={() => patchAnimate({ deskOrder: deskOrder === 'left-tools' ? 'right-tools' : 'left-tools' })}
      />
      <IconButton
        icon={IconChevronDown}
        label="Flip preview and timeline top/bottom"
        testId="animate-restack-rows"
        pressed={deskStack === 'timeline-top' || phoneStack === 'dock-top'}
        onClick={() =>
          patchAnimate({
            deskStack: deskStack === 'stage-top' ? 'timeline-top' : 'stage-top',
            phoneStack: phoneStack === 'stage-top' ? 'dock-top' : 'stage-top',
          })
        }
      />
      {hasScene && (
        <ToggleRow testId="animate-workspace-switch">
          <ToggleChip
            testId="animate-workspace-scene"
            pressed={workspace === 'scene'}
            label="3D Scene"
            onClick={() => patchAnimate({ workspace: 'scene' })}
          />
          <ToggleChip
            testId="animate-workspace-footage"
            pressed={workspace === 'footage'}
            label="Video Editor"
            onClick={() => patchAnimate({ workspace: 'footage' })}
          />
        </ToggleRow>
      )}
    </div>
  );
}

export function AnimateExportSlot(): JSX.Element {
  return (
    <div className={styles.headerSlot} data-testid="animate-export-slot">
      <AnimateExportButton />
    </div>
  );
}
