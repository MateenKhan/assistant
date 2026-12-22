import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChatEntry } from './chat-entry';

export type OpenTabs = {
  readonly tabs: readonly ChatEntry[];
  readonly closeTab: (id: string) => string | null;
};

export function startTabs(chats: readonly ChatEntry[], activeId: string | null, atStart: number): string[] {
  const ids = chats.slice(0, Math.max(0, atStart)).map((chat) => chat.id);
  if (activeId !== null && !ids.includes(activeId) && chats.some((chat) => chat.id === activeId)) ids.push(activeId);
  return ids;
}

export function neighbourTab(ids: readonly string[], closedId: string): string | null {
  const at = ids.indexOf(closedId);
  if (at < 0) return null;
  return ids[at + 1] ?? ids[at - 1] ?? null;
}

export function useOpenTabs(chats: readonly ChatEntry[], activeId: string | null, atStart: number): OpenTabs {
  const seeded = useRef(chats.length > 0);
  const [ids, setIds] = useState<readonly string[]>(() => startTabs(chats, activeId, atStart));
  useEffect(() => {
    setIds((now) => {
      if (!seeded.current && chats.length > 0) {
        seeded.current = true;
        return startTabs(chats, activeId, atStart);
      }
      const known = new Set(chats.map((chat) => chat.id));
      const kept = now.filter((id) => known.has(id));
      const next = activeId !== null && known.has(activeId) && !kept.includes(activeId) ? [...kept, activeId] : kept;
      return next.length === now.length && next.every((id, at) => id === now[at]) ? now : next;
    });
  }, [chats, activeId, atStart]);
  const tabs = useMemo(() => {
    const byId = new Map(chats.map((chat) => [chat.id, chat]));
    return ids.map((id) => byId.get(id)).filter((chat): chat is ChatEntry => chat !== undefined);
  }, [chats, ids]);
  const closeTab = useCallback(
    (id: string): string | null => {
      const next = neighbourTab(ids, id);
      setIds((now) => now.filter((entry) => entry !== id));
      return next;
    },
    [ids],
  );
  return { tabs, closeTab };
}
