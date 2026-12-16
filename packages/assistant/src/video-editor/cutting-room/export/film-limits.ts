export const FREE_TOP_RATE_FPS = 30;

const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const MORE_FILM_PLANS = 'The Video editor or Studio plan';
const PLAN_RATE_WORDS = 'with the Video editor or Studio plan';

export function rateNeedsPlan(fps: number): boolean {
  return fps > FREE_TOP_RATE_FPS;
}

export function rateHint(fps: number, locked: boolean): string | undefined {
  return locked && rateNeedsPlan(fps) ? PLAN_RATE_WORDS : undefined;
}

export function allowedRate<Rate extends number>(fps: Rate, locked: boolean, freeRate: Rate): Rate {
  return locked && rateNeedsPlan(fps) ? freeRate : fps;
}

function plural(count: number, unit: string): string {
  return `${count} ${unit}${count === 1 ? '' : 's'}`;
}

export function lengthWords(seconds: number): string {
  const whole = Math.ceil(seconds);
  const minutes = Math.floor(whole / SECONDS_PER_MINUTE);
  const rest = whole % SECONDS_PER_MINUTE;
  if (minutes === 0) return plural(rest, 'second');
  return rest === 0 ? plural(minutes, 'minute') : `${plural(minutes, 'minute')} ${plural(rest, 'second')}`;
}

export function limitLine(limitSeconds: number): string {
  return `Films up to ${lengthWords(limitSeconds)}`;
}

export function filmTooLong(lengthMs: number, limitSeconds: number): boolean {
  return lengthMs > limitSeconds * MS_PER_SECOND;
}

export function tooLongMessage(lengthMs: number, limitSeconds: number, planSeconds: number): string {
  const said = `This film is ${lengthWords(lengthMs / MS_PER_SECOND)} long and your account makes films up to ${lengthWords(limitSeconds)}.`;
  const more = limitSeconds < planSeconds ? ` ${MORE_FILM_PLANS} makes films up to ${lengthWords(planSeconds)}.` : ' Shorten the film to make it.';
  return `${said}${more}`;
}
