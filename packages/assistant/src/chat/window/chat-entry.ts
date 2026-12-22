export type ChatEntry = {
  readonly id: string;
  readonly name: string;
  readonly title?: string;
  readonly pinned?: boolean;
  readonly lastUsedAt: number;
};

export type ChatGroupName = 'pinned' | 'today' | 'yesterday' | 'earlier';

export type ChatGroup = { readonly name: ChatGroupName; readonly chats: readonly ChatEntry[] };

const GROUP_ORDER: readonly ChatGroupName[] = ['pinned', 'today', 'yesterday', 'earlier'];

const DAY_MS = 86_400_000;

function startOfDay(at: number): number {
  const day = new Date(at);
  day.setHours(0, 0, 0, 0);
  return day.getTime();
}

export function groupOf(chat: ChatEntry, now: number): ChatGroupName {
  if (chat.pinned) return 'pinned';
  const today = startOfDay(now);
  if (chat.lastUsedAt >= today) return 'today';
  return chat.lastUsedAt >= today - DAY_MS ? 'yesterday' : 'earlier';
}

export function matchesChat(chat: ChatEntry, query: string): boolean {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const text = `${chat.name} ${chat.title ?? ''}`.toLowerCase();
  return words.every((word) => text.includes(word));
}

export function groupChats(chats: readonly ChatEntry[], now: number, query = ''): ChatGroup[] {
  const buckets = new Map<ChatGroupName, ChatEntry[]>();
  for (const chat of chats) {
    if (!matchesChat(chat, query)) continue;
    const name = groupOf(chat, now);
    const bucket = buckets.get(name);
    if (bucket) bucket.push(chat);
    else buckets.set(name, [chat]);
  }
  const groups: ChatGroup[] = [];
  for (const name of GROUP_ORDER) {
    const bucket = buckets.get(name);
    if (bucket) groups.push({ name, chats: bucket.sort((a, b) => b.lastUsedAt - a.lastUsedAt) });
  }
  return groups;
}

export function tabsThatFit(chats: readonly ChatEntry[], activeId: string | null, widthPx: number, tabMinPx: number): ChatEntry[] {
  const room = Math.max(1, Math.floor(widthPx / tabMinPx));
  if (chats.length <= room) return [...chats];
  const shown = chats.slice(0, room);
  if (activeId === null || shown.some((chat) => chat.id === activeId)) return shown;
  const active = chats.find((chat) => chat.id === activeId);
  if (active) shown[shown.length - 1] = active;
  return shown;
}
