import type { ComponentType, LazyExoticComponent } from 'react';
import type { IconProps } from '../../components/EditorIcons';

export type AnimateLane = 'camera' | 'doors' | 'style' | 'video' | 'audio' | 'events' | 'text' | 'overlay' | 'music';

export type AnimateDraggable = {
  readonly id: string;
  readonly name: string;
  readonly lane: AnimateLane;
  readonly seconds: number;
  readonly icon?: ComponentType<IconProps>;
  readonly placeAt: (seconds: number) => void;
};

export type AnimateToolRow = {
  readonly id: string;
  readonly icon: ComponentType<IconProps>;
  readonly tone: string;
  readonly caption: string;
  readonly label: string;
  readonly options: LazyExoticComponent<ComponentType>;
  readonly draggables?: () => readonly AnimateDraggable[];
  readonly gate?: string;
  readonly shownWhen?: () => boolean;
};
