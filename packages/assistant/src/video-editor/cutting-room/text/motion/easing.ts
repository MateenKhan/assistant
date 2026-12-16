const HALF = 0.5;
const BACK_OVERSHOOT = 1.70158;
const ELASTIC_PERIOD = 0.3;
const ELASTIC_DECAY = 10;
const BOUNCE_SPAN = 2.75;
const BOUNCE_STRENGTH = 7.5625;
const BOUNCE_FIRST_STEP = 1 / BOUNCE_SPAN;
const BOUNCE_SECOND_STEP = 2 / BOUNCE_SPAN;
const BOUNCE_THIRD_STEP = 2.5 / BOUNCE_SPAN;
const BOUNCE_SECOND_CENTRE = 1.5 / BOUNCE_SPAN;
const BOUNCE_THIRD_CENTRE = 2.25 / BOUNCE_SPAN;
const BOUNCE_FOURTH_CENTRE = 2.625 / BOUNCE_SPAN;
const BOUNCE_SECOND_FLOOR = 0.75;
const BOUNCE_THIRD_FLOOR = 0.9375;
const BOUNCE_FOURTH_FLOOR = 0.984375;
const FULL_TURN = 2 * Math.PI;

export type Easing = (t: number) => number;

export const linear: Easing = (t) => t;
export const inQuad: Easing = (t) => t * t;
export const outQuad: Easing = (t) => t * (2 - t);
export const inOutQuad: Easing = (t) => (t < HALF ? 2 * t * t : -1 + (4 - 2 * t) * t);
export const inCubic: Easing = (t) => t * t * t;
export const outCubic: Easing = (t) => {
  const u = t - 1;
  return u * u * u + 1;
};
export const inOutCubic: Easing = (t) => (t < HALF ? 4 * t * t * t : (t - 1) * (2 * t - 2) * (2 * t - 2) + 1);
export const outBack: Easing = (t) => {
  const u = t - 1;
  return u * u * ((BACK_OVERSHOOT + 1) * u + BACK_OVERSHOOT) + 1;
};
export const outElastic: Easing = (t) => {
  if (t === 0 || t === 1) return t;
  const shift = ELASTIC_PERIOD / 4;
  return Math.pow(2, -ELASTIC_DECAY * t) * Math.sin(((t - shift) * FULL_TURN) / ELASTIC_PERIOD) + 1;
};
export const outBounce: Easing = (t) => {
  if (t < BOUNCE_FIRST_STEP) return BOUNCE_STRENGTH * t * t;
  if (t < BOUNCE_SECOND_STEP) return BOUNCE_STRENGTH * (t - BOUNCE_SECOND_CENTRE) * (t - BOUNCE_SECOND_CENTRE) + BOUNCE_SECOND_FLOOR;
  if (t < BOUNCE_THIRD_STEP) return BOUNCE_STRENGTH * (t - BOUNCE_THIRD_CENTRE) * (t - BOUNCE_THIRD_CENTRE) + BOUNCE_THIRD_FLOOR;
  return BOUNCE_STRENGTH * (t - BOUNCE_FOURTH_CENTRE) * (t - BOUNCE_FOURTH_CENTRE) + BOUNCE_FOURTH_FLOOR;
};

export type Spring = { readonly mass: number; readonly damping: number; readonly stiffness: number };

export function springAt(spring: Spring, seconds: number): number {
  if (!(seconds > 0)) return 0;
  const natural = Math.sqrt(spring.stiffness / spring.mass);
  const ratio = spring.damping / (2 * Math.sqrt(spring.stiffness * spring.mass));
  if (ratio >= 1) return 1 - Math.exp(-natural * seconds) * (1 + natural * seconds);
  const damped = natural * Math.sqrt(1 - ratio * ratio);
  return 1 - Math.exp(-ratio * natural * seconds) * (Math.cos(damped * seconds) + ((ratio * natural) / damped) * Math.sin(damped * seconds));
}

export function clampUnit(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}
