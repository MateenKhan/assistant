import { H } from '../third-party/hyperframes/shader-common';
import { SHADERS } from '../third-party/hyperframes/shader-registry';

export type TransitionRow = { readonly id: string; readonly name: string; readonly shader: string | null; readonly defaultLengthMs: number };

export const NO_TRANSITION = 'none';
export const CROSS_DISSOLVE = 'cross-dissolve';
export const DEFAULT_TRANSITION_MS = 500;

const CROSS_DISSOLVE_SHADER = `${H}void main(){gl_FragColor=vec4(mix(texture2D(u_from,v_uv).rgb,texture2D(u_to,v_uv).rgb,u_progress),1.);}`;
const FADE_THROUGH_BLACK_SHADER = `${H}void main(){vec3 a=texture2D(u_from,v_uv).rgb;vec3 b=texture2D(u_to,v_uv).rgb;float side=step(.5,u_progress);float dim=abs(u_progress*2.-1.);gl_FragColor=vec4(mix(a,b,side)*dim,1.);}`;

function taken(id: string, name: string): TransitionRow {
  return { id, name, shader: SHADERS[id]?.frag ?? null, defaultLengthMs: DEFAULT_TRANSITION_MS };
}

export const TRANSITION_ROWS: readonly TransitionRow[] = [
  { id: NO_TRANSITION, name: 'None', shader: null, defaultLengthMs: DEFAULT_TRANSITION_MS },
  { id: CROSS_DISSOLVE, name: 'Cross dissolve', shader: CROSS_DISSOLVE_SHADER, defaultLengthMs: DEFAULT_TRANSITION_MS },
  { id: 'fade-through-black', name: 'Fade through black', shader: FADE_THROUGH_BLACK_SHADER, defaultLengthMs: DEFAULT_TRANSITION_MS },
  taken('flash-through-white', 'Flash through white'),
  taken('whip-pan', 'Whip pan'),
  taken('sdf-iris', 'Iris'),
  taken('cinematic-zoom', 'Zoom'),
  taken('chromatic-split', 'Colour split'),
  taken('ripple-waves', 'Ripple'),
  taken('swirl-vortex', 'Swirl'),
  taken('cross-warp-morph', 'Warp morph'),
  taken('domain-warp', 'Ink warp'),
  taken('glitch', 'Glitch'),
  taken('gravitational-lens', 'Lens pull'),
  taken('thermal-distortion', 'Heat shimmer'),
  taken('ridged-burn', 'Burn'),
  taken('light-leak', 'Light leak'),
];

const ROW_BY_ID: ReadonlyMap<string, TransitionRow> = new Map(TRANSITION_ROWS.map((row) => [row.id, row]));

export function transitionRow(id: string): TransitionRow | null {
  return ROW_BY_ID.get(id) ?? null;
}

export function isTransitionKind(id: unknown): id is string {
  return typeof id === 'string' && id !== NO_TRANSITION && ROW_BY_ID.has(id);
}
