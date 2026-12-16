import { useEffect, useMemo, useRef, useState } from 'react';
import { recoveredLibraryFile } from '../sounds/sound-library';
import { keptStore } from '../storage/take-store';
import type { Take } from '../storage/takes';

export function useTakeUrls(takes: readonly Take[]): ReadonlyMap<string, string> {
  const cache = useRef(new Map<string, { blob: Blob; url: string }>());
  const urls = useMemo(() => {
    const live = new Map<string, string>();
    for (const take of takes) {
      const held = cache.current.get(take.id);
      if (held?.blob === take.blob) {
        live.set(take.id, held.url);
        continue;
      }
      const url = URL.createObjectURL(take.blob);
      cache.current.set(take.id, { blob: take.blob, url });
      live.set(take.id, url);
    }
    for (const [id, held] of cache.current) {
      if (live.has(id)) continue;
      URL.revokeObjectURL(held.url);
      cache.current.delete(id);
    }
    return live;
  }, [takes]);
  useEffect(() => {
    const held = cache.current;
    return () => {
      for (const each of held.values()) URL.revokeObjectURL(each.url);
      held.clear();
    };
  }, []);
  return urls;
}

export function useFileUrls(fileIds: readonly string[]): ReadonlyMap<string, string> {
  const [urls, setUrls] = useState<ReadonlyMap<string, string>>(new Map());
  const key = [...new Set(fileIds)].sort().join('|');
  useEffect(() => {
    let live = true;
    const made: string[] = [];
    const wanted = key ? key.split('|') : [];
    void keptStore()
      .then((store) => Promise.all(wanted.map(async (id) => [id, (await store.file(id)) ?? (await recoveredLibraryFile(id))] as const)))
      .then((files) => {
        const next = new Map<string, string>();
        for (const [id, file] of files) {
          if (!file) continue;
          const url = URL.createObjectURL(file.blob);
          made.push(url);
          next.set(id, url);
        }
        if (live) setUrls(next);
        else for (const url of made) URL.revokeObjectURL(url);
      })
      .catch(() => undefined);
    return () => {
      live = false;
      for (const url of made) URL.revokeObjectURL(url);
    };
  }, [key]);
  return urls;
}
