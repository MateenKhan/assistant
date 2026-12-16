import { useMessageSettings } from './message-list-settings';
import type { MessageSource } from './message-types';
import { SafeLink } from './SafeLink';

export type MessageSourcesProps = {
  sources: readonly MessageSource[] | undefined;
};

export function MessageSources({ sources }: MessageSourcesProps) {
  const { labels } = useMessageSettings();
  if (!sources || sources.length === 0) return null;
  return (
    <nav className="assistant-sources" aria-label={labels.sources} data-testid="message-sources">
      <p className="assistant-sources-title">{labels.sources}</p>
      <ul className="assistant-sources-list">
        {sources.map((source) => (
          <li key={source.id} className="assistant-source" data-testid={`message-source-${source.id}`}>
            <SafeLink href={source.link} data-testid={`message-source-${source.id}-link`}>
              {source.title}
            </SafeLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
