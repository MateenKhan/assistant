import { useMemo, useRef, type KeyboardEvent, type MouseEvent } from 'react';
import { Highlight } from '../../search/Highlight';
import { kindOf, searchEntries, TITLE_FIELD, type SearchEntry, type SearchIndex } from '../../search/search-entry';
import { Icon } from '../../ui/Icon';
import type { SearchSettings } from './search-settings';
import './search.css';

export type OpenEntry = (entry: SearchEntry, event: MouseEvent<HTMLAnchorElement>) => void;

export type SearchResultsProps = {
  index: SearchIndex;
  query: string;
  settings: SearchSettings;
  onOpen?: OpenEntry;
  'data-testid': string;
};

const KEY_STEPS: Readonly<Record<string, (at: number, count: number) => number>> = {
  ArrowDown: (at, count) => Math.min(count - 1, at + 1),
  ArrowUp: (at) => Math.max(0, at - 1),
  Home: () => 0,
  End: (_at, count) => count - 1,
};

export function SearchResults({ index, query, settings, onOpen, 'data-testid': testId }: SearchResultsProps) {
  const outcome = useMemo(() => searchEntries(index, query, settings.maxResults), [index, query, settings.maxResults]);
  const list = useRef<HTMLUListElement>(null);
  const { labels } = settings;

  const onKeyDown = (event: KeyboardEvent<HTMLUListElement>): void => {
    const step = KEY_STEPS[event.key];
    const links = list.current?.querySelectorAll<HTMLAnchorElement>('a');
    if (!step || !links || links.length === 0) return;
    event.preventDefault();
    const at = Array.prototype.indexOf.call(links, document.activeElement) as number;
    links[step(at, links.length)]?.focus();
  };

  if (outcome.results.length === 0) {
    return (
      <p className="assistant-search-nothing" role="status" data-testid={`${testId}-nothing`}>
        {labels.nothingFound(query.trim())}
      </p>
    );
  }

  return (
    <section className="assistant-search" aria-label={labels.list} data-testid={testId}>
      <p className="assistant-search-count" data-testid={`${testId}-count`}>
        {labels.count(outcome.results.length, outcome.total)}
      </p>
      {outcome.closeSpelling ? (
        <p className="assistant-search-spelling" data-testid={`${testId}-spelling`}>
          {labels.closeSpelling(outcome.closeSpelling.asked, outcome.closeSpelling.used)}
        </p>
      ) : null}
      <ul className="assistant-search-list" ref={list} onKeyDown={onKeyDown} data-testid={`${testId}-list`}>
        {outcome.results.map(({ item, ranges }) => {
          const kind = kindOf(settings.kinds, item.kind);
          return (
            <li key={item.id}>
              <a
                className="assistant-search-row"
                href={item.href}
                data-testid={`${testId}-row`}
                data-entry={item.id}
                onClick={onOpen ? (event) => onOpen(item, event) : undefined}
              >
                <Icon name={kind.icon} />
                <span className="assistant-search-text">
                  <span className="assistant-search-title">
                    <Highlight text={item.title} ranges={ranges} field={TITLE_FIELD} markClass="assistant-search-mark" />
                  </span>
                  {item.path?.length ? <span className="assistant-search-path">{item.path.join(' › ')}</span> : null}
                </span>
                <span className="assistant-search-chip">{kind.label}</span>
                <span className="assistant-search-arrow">
                  <Icon name="open-link" size={16} />
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
