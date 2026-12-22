import { useMessageSettings } from './message-list-settings';

export type MessageTimeProps = {
  at: number | undefined;
};

export function MessageTime({ at }: MessageTimeProps) {
  const { locale, showTime } = useMessageSettings();
  if (!showTime || at === undefined || !Number.isFinite(at)) return null;
  const date = new Date(at);
  return (
    <time
      className="assistant-time"
      dateTime={date.toISOString()}
      title={new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date)}
      data-testid="message-time"
    >
      {new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(date)}
    </time>
  );
}
