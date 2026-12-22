import { ChatSaveError, saveProblemOf, type ChatBackend, type ChatChange, type HeadCounts, type SaveProblem, type StoredMessage } from './chat-backend';
import type { ChatHead, SavedNote } from './chat-format';

export type Saving = { state: 'saved' | SaveProblem; unsavedIds: readonly string[]; previewsLeftOut: boolean };

export type SaveQueueOptions = {
  backend: ChatBackend;
  maxChats: number;
  maxBytes: number;
  headFor: (id: string) => ChatHead | undefined;
  onSaving: (saving: Saving) => void;
};

export type SaveQueue = {
  head(id: string, patch: Partial<ChatHead>): void;
  messages(id: string, records: readonly StoredMessage[], add: HeadCounts): void;
  notes(id: string, notes: readonly SavedNote[]): void;
  emptied(id: string): void;
  pending(id: string): boolean;
  known(id: string): boolean;
  settled(id: string): Promise<void>;
  remove(id: string): Promise<void>;
  adopt(heads: readonly ChatHead[]): void;
  report(problem: SaveProblem): void;
};

type Draft = {
  head: Partial<ChatHead>;
  add: HeadCounts;
  notes: readonly SavedNote[] | null;
  put: Map<string, StoredMessage>;
  emptyFirst: boolean;
};

const NO_COUNTS: Readonly<HeadCounts> = { messageCount: 0, questionCount: 0, bytes: 0 };

function emptyDraft(): Draft {
  return { head: {}, add: { ...NO_COUNTS }, notes: null, put: new Map(), emptyFirst: false };
}

function sum(a: HeadCounts, b: HeadCounts): HeadCounts {
  return { messageCount: a.messageCount + b.messageCount, questionCount: a.questionCount + b.questionCount, bytes: a.bytes + b.bytes };
}

function together(older: Draft, newer: Draft | undefined): Draft {
  if (!newer) return older;
  if (newer.emptyFirst) return { ...newer, head: { ...older.head, ...newer.head } };
  return {
    head: { ...older.head, ...newer.head },
    add: sum(older.add, newer.add),
    notes: newer.notes ?? older.notes,
    put: new Map([...older.put, ...newer.put]),
    emptyFirst: older.emptyFirst,
  };
}

function withoutPreviews(change: ChatChange): ChatChange | null {
  let spared = 0;
  const put = (change.put ?? []).map((record) => {
    if (!record.message.attachments.some((file) => file.preview !== undefined)) return record;
    const attachments = record.message.attachments.map(({ preview, ...kept }) => {
      spared += preview?.length ?? 0;
      return kept;
    });
    return { ...record, message: { ...record.message, attachments } };
  });
  if (spared === 0) return null;
  return { ...change, put, add: { ...change.add, bytes: (change.add?.bytes ?? 0) - spared } };
}

function hasPreviews(change: ChatChange): boolean {
  return (change.put ?? []).some((record) => record.message.attachments.some((file) => file.preview !== undefined));
}

export function createSaveQueue(options: SaveQueueOptions): SaveQueue {
  const { backend } = options;
  const drafts = new Map<string, Draft>();
  const chains = new Map<string, Promise<void>>();
  const scheduled = new Set<string>();
  const stored = new Map<string, number>();
  const unsaved = new Map<string, SaveProblem>();
  let lastProblem: SaveProblem | null = null;
  let previewsLeftOut = false;

  function tell(): void {
    const state = unsaved.size === 0 && lastProblem === null ? 'saved' : (lastProblem ?? 'unavailable');
    options.onSaving({ state, unsavedIds: [...unsaved.keys()], previewsLeftOut });
  }

  function draftOf(id: string): Draft {
    const have = drafts.get(id);
    if (have) return have;
    const made = emptyDraft();
    drafts.set(id, made);
    return made;
  }

  function after(id: string, work: () => Promise<void>): Promise<void> {
    const next = (chains.get(id) ?? Promise.resolve()).then(work, work);
    chains.set(id, next);
    return next;
  }

  function touch(id: string): void {
    if (scheduled.has(id)) return;
    scheduled.add(id);
    void after(id, () => flush(id));
  }

  function refuseWhenFull(id: string, change: ChatChange): void {
    if (!stored.has(id) && stored.size >= options.maxChats) throw new ChatSaveError('full', 'The limit of saved chats is reached.');
    const adding = change.add?.bytes ?? 0;
    if (adding <= 0) return;
    let total = adding;
    for (const bytes of stored.values()) total += bytes;
    if (total > options.maxBytes) throw new ChatSaveError('full', 'The space for saved chats is used up.');
  }

  async function flush(id: string): Promise<void> {
    scheduled.delete(id);
    const draft = drafts.get(id);
    if (!draft) return;
    drafts.delete(id);
    const local = options.headFor(id);
    const fresh: ChatHead | undefined = local ? { ...local, ...NO_COUNTS } : undefined;
    const change: ChatChange = {
      head: draft.head,
      add: draft.add,
      put: [...draft.put.values()],
      emptyFirst: draft.emptyFirst,
      ...(draft.notes ? { notes: draft.notes } : {}),
    };
    const write = async (wanted: ChatChange): Promise<ChatHead> => {
      refuseWhenFull(id, wanted);
      const first = stored.has(id) || !fresh ? wanted : { ...wanted, create: fresh };
      const written = (await backend.write(id, first)) ?? (fresh ? await backend.write(id, { ...wanted, create: fresh }) : undefined);
      if (!written) throw new ChatSaveError('unavailable', 'The chat no longer exists.');
      return written;
    };
    try {
      let written: ChatHead;
      const leftOutBefore = previewsLeftOut;
      try {
        written = await write(change);
        if (hasPreviews(change)) previewsLeftOut = false;
      } catch (error) {
        const lean = saveProblemOf(error) === 'full' ? withoutPreviews(change) : null;
        if (!lean) throw error;
        written = await write(lean);
        previewsLeftOut = true;
      }
      stored.set(id, written.bytes);
      const hadProblem = lastProblem !== null || leftOutBefore !== previewsLeftOut;
      unsaved.delete(id);
      if (unsaved.size === 0) lastProblem = null;
      if (hadProblem) tell();
      for (const other of unsaved.keys()) if (drafts.has(other)) touch(other);
    } catch (error) {
      drafts.set(id, together(draft, drafts.get(id)));
      lastProblem = saveProblemOf(error);
      unsaved.set(id, lastProblem);
      tell();
    }
  }

  return {
    head: (id, patch) => {
      Object.assign(draftOf(id).head, patch);
      touch(id);
    },
    messages: (id, records, add) => {
      const draft = draftOf(id);
      for (const record of records) draft.put.set(record.message.id, record);
      draft.add = sum(draft.add, add);
      touch(id);
    },
    notes: (id, notes) => {
      draftOf(id).notes = notes;
      touch(id);
    },
    emptied: (id) => {
      const draft = draftOf(id);
      draft.put.clear();
      draft.add = { ...NO_COUNTS };
      draft.notes = [];
      draft.emptyFirst = true;
      Object.assign(draft.head, NO_COUNTS);
      touch(id);
    },
    pending: (id) => drafts.has(id),
    known: (id) => stored.has(id),
    settled: (id) => chains.get(id) ?? Promise.resolve(),
    remove: (id) =>
      after(id, async () => {
        drafts.delete(id);
        scheduled.delete(id);
        try {
          await backend.remove(id);
          stored.delete(id);
          unsaved.delete(id);
          if (unsaved.size === 0) lastProblem = null;
          tell();
          for (const other of unsaved.keys()) if (drafts.has(other)) touch(other);
        } catch (error) {
          lastProblem = saveProblemOf(error);
          tell();
        }
      }),
    adopt: (heads) => {
      const seen = new Set<string>();
      for (const head of heads) {
        seen.add(head.id);
        stored.set(head.id, head.bytes);
      }
      for (const id of [...stored.keys()]) if (!seen.has(id) && !drafts.has(id)) stored.delete(id);
    },
    report: (problem) => {
      lastProblem = problem;
      tell();
    },
  };
}
