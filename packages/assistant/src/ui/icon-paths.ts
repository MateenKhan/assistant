export type IconShape = {
  readonly main: readonly string[];
  readonly second?: readonly string[];
};

const ring = (cx: number, cy: number, r: number): string =>
  `M${cx + r} ${cy}a${r} ${r} 0 1 1-${2 * r} 0 ${r} ${r} 0 0 1 ${2 * r} 0Z`;

export const ICON_PATHS = {
  send: { main: ['M4 12 20 4l-6 16-3-7-7-1Z', 'M11 13l9-9'] },
  stop: { main: ['M7 6h10a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1Z'] },
  close: { main: ['M6 6l12 12', 'M18 6 6 18'] },
  plus: { main: ['M12 5v14', 'M5 12h14'] },
  copy: { main: ['M9 9h11v11H9Z', 'M5 15H4V4h11v1'] },
  wrap: { main: ['M4 6h16', 'M4 12h13a3 3 0 0 1 0 6h-4', 'M15 16l-2 2 2 2', 'M4 18h5'] },
  format: { main: ['M4 6h16', 'M8 10h12', 'M8 14h12', 'M4 18h16'] },
  download: { main: ['M12 4v11', 'M7 10l5 5 5-5', 'M5 20h14'] },
  save: { main: ['M5 4h11l3 3v13H5Z', 'M8 4v5h7V4', 'M8 20v-6h8v6'] },
  crown: { main: ['M4 17 3 7l5 4 4-7 4 7 5-4-1 10Z'], second: ['M4 21h16'] },
  conversations: { main: ['M4 5h11v8H8l-4 3Z', 'M9 16v1h7l4 3V10h-2'] },
  key: { main: [ring(8, 12, 4), 'M12 12h9', 'M18 12v3', 'M21 12v2'] },
  coins: {
    main: ['M4 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5', 'M4 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7'],
    second: ['M4 7c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3Z'],
  },
  mention: { main: [ring(12, 12, 4), 'M16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8'] },
  image: { main: ['M4 5h16v14H4Z', 'M4 16l5-5 4 4 2-2 5 5'], second: [ring(15, 9, 1.5)] },
  play: { main: ['M8 5.5v13L18.5 12Z'] },
  attach: {
    main: ['M20 11.5 12.5 19a5 5 0 0 1-7-7L13 4.5a3.3 3.3 0 0 1 4.7 4.7l-7.5 7.5a1.7 1.7 0 0 1-2.4-2.4l6.7-6.8'],
  },
  chevron: { main: ['M6 9l6 6 6-6'] },
  'arrow-down': { main: ['M12 5v14', 'M6 13l6 6 6-6'] },
  undo: { main: ['M9 14 4 9l5-5', 'M4 9h10a6 6 0 0 1 0 12h-3'] },
  check: { main: ['M5 12.5 10 17 19 7'] },
  trash: { main: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13'], second: ['M10 11v6', 'M14 11v6'] },
  refresh: { main: ['M20 12a8 8 0 1 1-2.3-5.7', 'M20 4v5h-5'] },
  'zoom-in': { main: [ring(10.5, 10.5, 6.5), 'M15.2 15.2 20 20'], second: ['M10.5 8v5', 'M8 10.5h5'] },
  'zoom-out': { main: [ring(10.5, 10.5, 6.5), 'M15.2 15.2 20 20'], second: ['M8 10.5h5'] },
  fit: { main: ['M4 9V4h5', 'M15 4h5v5', 'M20 15v5h-5', 'M9 20H4v-5'] },
  eye: { main: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z'], second: [ring(12, 12, 3)] },
  lock: { main: ['M6 11h12v9H6Z', 'M8 11V8a4 4 0 0 1 8 0v3'], second: ['M12 14v3'] },
  mute: { main: ['M4 9h4l5-4v14l-5-4H4Z'], second: ['M16 9l5 6', 'M21 9l-5 6'] },
  share: { main: ['M12 15V3', 'M8 7l4-4 4 4', 'M5 12v8h14v-8'] },
  'show-me': { main: ['M5 4 19 11l-6 2-2 6Z'], second: ['M15 15l5 5'] },
  info: { main: [ring(12, 12, 9), 'M12 11v6'], second: ['M12 7.5v.5'] },
  file: { main: ['M6 3h8l4 4v14H6Z', 'M14 3v4h4'] },
  folder: { main: ['M3 6h6l2 2h10v11H3Z'] },
  settings: { main: ['M4 7h8', 'M16 7h4', 'M4 17h4', 'M12 17h8'], second: [ring(14, 7, 2), ring(10, 17, 2)] },
  account: { main: [ring(12, 8, 4), 'M4 21a8 8 0 0 1 16 0'] },
  search: { main: [ring(11, 11, 7), 'M21 21l-5-5'] },
  'open-link': { main: ['M7 17 17 7', 'M8 7h9v9'] },
  video: { main: ['M4 7h10a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1Z', 'M15 11l6-3v8l-6-3'] },
  mic: { main: ['M9 6a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0Z', 'M5 11a7 7 0 0 0 14 0'], second: ['M12 18v3', 'M9 21h6'] },
  more: { main: [ring(5, 12, 1), ring(12, 12, 1), ring(19, 12, 1)] },
  back: { main: ['M19 12H5', 'M11 6l-6 6 6 6'] },
  forward: { main: ['M5 12h14', 'M13 6l6 6-6 6'] },
  'arrow-up': { main: ['M12 19V5', 'M6 11l6-6 6 6'] },
  'new-chat': {
    main: ['M12 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6', 'M17.5 3.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4Z'],
  },
  edit: { main: ['M4 20h4L19 9l-4-4L4 16Z', 'M13 7l4 4'] },
  pin: { main: ['M9 4h6l-1 6 3 3H7l3-3Z', 'M12 13v7'] },
  'thumb-up': {
    main: ['M7 11v9H4v-9Z', 'M7 11l4-7a2 2 0 0 1 2 2v4h5a2 2 0 0 1 2 2.3l-1 6a2 2 0 0 1-2 1.7H7'],
  },
  'thumb-down': {
    main: ['M7 13V4H4v9Z', 'M7 13l4 7a2 2 0 0 0 2-2v-4h5a2 2 0 0 0 2-2.3l-1-6A2 2 0 0 0 17 4H7'],
  },
  'chat-list': { main: ['M4 5h16v14H4Z', 'M9 5v14'] },
  taller: { main: ['M12 4v16', 'M8 8l4-4 4 4', 'M8 16l4 4 4-4'] },
  wider: { main: ['M4 12h16', 'M8 8l-4 4 4 4', 'M16 8l4 4-4 4'] },
  warning: { main: ['M12 4 2.8 20h18.4Z', 'M12 10v4.5'], second: ['M12 17v.4'] },
  target: { main: [ring(12, 12, 7), 'M12 2v5', 'M12 17v5', 'M2 12h5', 'M17 12h5'], second: [ring(12, 12, 1)] },
  cart: { main: ['M3 4h2.5l2.2 11h10.6L20.5 7H6.2'], second: [ring(9, 19, 1.25), ring(17, 19, 1.25)] },
  erase: { main: ['M4 20h16', 'M6.5 16.5l9-9 4 4-6.5 6.5H9Z'] },
} as const satisfies Record<string, IconShape>;

export type IconName = keyof typeof ICON_PATHS;

export const ICON_NAMES = Object.keys(ICON_PATHS) as IconName[];
