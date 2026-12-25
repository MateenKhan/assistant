export type DayPart = 'night' | 'morning' | 'afternoon' | 'evening';

const MORNING_FROM = 5;
const AFTERNOON_FROM = 12;
const EVENING_FROM = 17;
const NIGHT_FROM = 22;

export function dayPart(hour: number): DayPart {
  if (hour < MORNING_FROM || hour >= NIGHT_FROM) return 'night';
  if (hour < AFTERNOON_FROM) return 'morning';
  return hour < EVENING_FROM ? 'afternoon' : 'evening';
}
