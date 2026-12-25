import { useEffect, useState } from 'react';
import { dayPart, type DayPart } from './day-part';

const LOOK_AGAIN_MS = 60_000;

const now = (): DayPart => dayPart(new Date().getHours());

export function useDayPart(): DayPart {
  const [part, setPart] = useState(now);
  useEffect(() => {
    const timer = setInterval(() => setPart(now()), LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, []);
  return part;
}
