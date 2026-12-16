import { useEffect, useState } from 'react';

const COARSE_QUERY = '(pointer: coarse), (hover: none)';

const PHONE_QUERY = '(pointer: coarse), (hover: none), (max-width: 767px)';

function readQuery(query: string): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia(query).matches;
}

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => readQuery(query));
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

export function useCoarsePointer(): boolean {
  return useMediaQuery(COARSE_QUERY);
}

export function usePhoneLayout(): boolean {
  return useMediaQuery(PHONE_QUERY);
}
