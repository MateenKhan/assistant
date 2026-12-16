import type { IconProps } from '../components/EditorIcons';
import type { EventSettings } from './event-list-model';

export type KindSettingsProps = {
  readonly settings: EventSettings;
  readonly onSettings: (settings: EventSettings) => void;
  readonly testId: string;
};

export type EventKind = {
  readonly id: string;
  readonly icon: (props: IconProps) => JSX.Element;
  readonly label: string;
  readonly defaults: EventSettings;
  readonly addable?: boolean;
  readonly Settings?: (props: KindSettingsProps) => JSX.Element | null;
};

export type EventListView = {
  readonly fps: number;
  readonly beats: readonly number[];
  readonly playSeconds: number;
  readonly endSeconds: number;
};
