import { createContext, useContext } from 'react';
import { type TimelineHost, timelineHost } from './host-port';

export const TimelineHostContext = createContext<TimelineHost | null>(null);

export function useTimelineHost(): TimelineHost {
  return useContext(TimelineHostContext) ?? timelineHost();
}
