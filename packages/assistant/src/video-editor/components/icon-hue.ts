import type { CSSProperties } from 'react';

export function hueStyle(hue: string): CSSProperties {
  return { '--btn-tone': hue } as CSSProperties;
}

export function hueColour(hue: string): CSSProperties {
  return { ...hueStyle(hue), color: hue };
}
