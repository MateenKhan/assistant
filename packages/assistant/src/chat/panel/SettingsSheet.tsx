import { useEffect, useRef, type KeyboardEvent } from 'react';
import { IconButton } from '../../ui/IconButton';
import { AiSettings, type AiSettingsProps } from '../settings/AiSettings';
import type { PanelLabels } from './panel-settings';

export type SettingsSheetProps = {
  settings: AiSettingsProps;
  labels: PanelLabels;
  onClose: () => void;
  'data-testid': string;
};

export function SettingsSheet({ settings, labels, onClose, 'data-testid': testId }: SettingsSheetProps) {
  const sheet = useRef<HTMLDivElement>(null);
  useEffect(() => {
    sheet.current?.querySelector<HTMLElement>('button, input, select, textarea, [tabindex]')?.focus();
  }, []);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'Escape') return;
    event.stopPropagation();
    onClose();
  };
  return (
    <div
      ref={sheet}
      className="assistant-panel-sheet"
      role="dialog"
      aria-modal="true"
      aria-label={labels.settingsTitle}
      data-testid={testId}
      onKeyDown={onKeyDown}
    >
      <div className="assistant-panel-sheet-bar">
        <h2 className="assistant-panel-sheet-title">{labels.settingsTitle}</h2>
        <IconButton icon="close" aria-label={labels.closeSettings} data-testid={`${testId}-close`} onPress={onClose} />
      </div>
      <div className="assistant-panel-sheet-body">
        <AiSettings {...settings} />
      </div>
    </div>
  );
}
