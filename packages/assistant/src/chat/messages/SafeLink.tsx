import type { ReactNode } from 'react';

const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:']);

export function safeHref(href: string | undefined): string | null {
  if (!href) return null;
  try {
    const url = new URL(href, 'https://invalid.local/');
    if (url.origin === 'https://invalid.local') return null;
    return SAFE_SCHEMES.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export type SafeLinkProps = {
  href?: string;
  title?: string;
  children?: ReactNode;
};

export function SafeLink({ href, title, children }: SafeLinkProps) {
  const safe = safeHref(href);
  if (!safe) return <span className="assistant-md-link-text">{children}</span>;
  return (
    <a href={safe} title={title} target="_blank" rel="noopener noreferrer" className="assistant-md-link">
      {children}
    </a>
  );
}

export type SafeImageLinkProps = {
  src?: string;
  alt?: string;
};

export function SafeImageLink({ src, alt }: SafeImageLinkProps) {
  return <SafeLink href={src}>{alt || src}</SafeLink>;
}
