import type { CSSProperties } from 'react';
import { COLOUR_VARIABLES, type ColourRole } from '../config/assistant-config';
import { ICON_PATHS, type IconName, type IconShape } from './icon-paths';
import './ui.css';

export const ICON_SECOND_VARIABLE = '--assistant-icon-second';

export type IconProps = {
  name: IconName;
  secondRole?: ColourRole;
  size?: number;
};

export function Icon({ name, secondRole, size = 20 }: IconProps) {
  const shape: IconShape = ICON_PATHS[name];
  const style = secondRole
    ? ({ [ICON_SECOND_VARIABLE]: `var(${COLOUR_VARIABLES[secondRole]})` } as CSSProperties)
    : undefined;
  return (
    <svg
      className="assistant-icon"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      data-icon={name}
      style={style}
    >
      {shape.main.map((d) => (
        <path key={d} d={d} />
      ))}
      {shape.second?.map((d) => (
        <path key={d} d={d} className="assistant-icon-second" />
      ))}
    </svg>
  );
}
