import { textParts } from './host-port';
import { useTextInput } from './use-text-input';

export default function FilmEventsOptions(): JSX.Element {
  const tools = useTextInput();
  const { EventsSheet } = textParts();
  return <EventsSheet {...tools} />;
}
