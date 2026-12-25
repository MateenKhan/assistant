import type { ReactNode } from 'react';
import { cardLink } from '../card-data/card-links';
import { useCardSurroundings } from './card-context';

export type CardAnchorProps = {
  href: string | undefined;
  name: string;
  className?: string;
  children: ReactNode;
  'data-testid': string;
};

export function CardAnchor({ href, name, className, children, 'data-testid': testId }: CardAnchorProps) {
  const { settings, words } = useCardSurroundings();
  const safe = cardLink(href);
  if (!safe) return null;
  const newTab = settings.linksOpen === 'new-tab';
  return (
    <a
      href={safe}
      className={className}
      data-testid={testId}
      aria-label={newTab ? words.say('card.new-tab', { title: name }) : name}
      {...(newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      {children}
    </a>
  );
}
