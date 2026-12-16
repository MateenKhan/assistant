export const TOOL_HUE = {
  camera: 'var(--tool-camera)',
  media: 'var(--tool-media)',
  text: 'var(--tool-text)',
  audio: 'var(--tool-audio)',
  composer: 'var(--tool-composer)',
  effects: 'var(--tool-effects)',
  events: 'var(--tool-events)',
  edit: 'var(--tool-edit)',
  danger: 'var(--tool-danger)',
} as const;

export type ToolFamily = keyof typeof TOOL_HUE;

const LANE_FAMILY: Readonly<Record<string, ToolFamily>> = {
  camera: 'camera',
  doors: 'camera',
  style: 'effects',
  video: 'media',
  audio: 'audio',
  events: 'events',
  text: 'text',
  overlay: 'text',
  music: 'composer',
};

export function laneHue(lane: string): string {
  return TOOL_HUE[LANE_FAMILY[lane] ?? 'edit'];
}

export const TOOLBAR_HUE = {
  play: TOOL_HUE.audio,
  zoom: TOOL_HUE.camera,
  snap: TOOL_HUE.composer,
  cut: TOOL_HUE.text,
  copy: TOOL_HUE.media,
  remove: TOOL_HUE.danger,
  record: TOOL_HUE.danger,
} as const;
