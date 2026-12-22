import type { ChatNote, ChatNotePage } from '../../../chat-events';
import { cutText, tokensOf, type MemorySettings } from './memory-settings';
import { noteLine } from './note';

export type Compacted = { notes: ChatNote[]; changed: boolean };

export function notesTokens(notes: readonly ChatNote[], settings: MemorySettings): number {
  return notes.reduce((sum, note) => sum + tokensOf(noteLine(note), settings), 0);
}

export function sameTopic(a: string, b: string): boolean {
  return a.trim().toLowerCase() === b.trim().toLowerCase();
}

function joinPages(a: readonly ChatNotePage[], b: readonly ChatNotePage[], limit: number): ChatNotePage[] {
  const seen = new Set<string>();
  const joined: ChatNotePage[] = [];
  for (const page of [...b, ...a]) {
    const key = page.address || page.title;
    if (seen.has(key)) continue;
    seen.add(key);
    joined.push(page);
  }
  return joined.slice(0, limit);
}

function joinNotes(a: ChatNote, b: ChatNote, settings: MemorySettings): ChatNote {
  return {
    topic: b.topic,
    question: cutText(`${a.question}; ${b.question}`, settings.noteQuestionChars),
    answer: b.answer,
    pages: joinPages(a.pages, b.pages, settings.notePages),
    at: b.at,
    joined: (a.joined ?? 1) + (b.joined ?? 1),
  };
}

function fullestTopic(notes: readonly ChatNote[]): number[] {
  let best: number[] = [];
  notes.forEach((note, index) => {
    if (notes.findIndex((other) => sameTopic(other.topic, note.topic)) !== index) return;
    const rows = notes.flatMap((other, at) => (sameTopic(other.topic, note.topic) ? [at] : []));
    if (rows.length > best.length) best = rows;
  });
  return best;
}

function overFull(notes: readonly ChatNote[], settings: MemorySettings): boolean {
  if (notesTokens(notes, settings) > settings.notesTokenLimit) return true;
  return fullestTopic(notes).length > settings.notesPerTopic;
}

export function compactNotes(given: readonly ChatNote[], settings: MemorySettings): Compacted {
  let notes = [...given];
  let changed = false;
  while (notes.length > 1 && overFull(notes, settings)) {
    const rows = fullestTopic(notes);
    const first = rows[0];
    const second = rows[1];
    if (first === undefined || second === undefined) {
      notes = notes.slice(1);
    } else {
      const joined = joinNotes(notes[first] as ChatNote, notes[second] as ChatNote, settings);
      notes = notes.flatMap((note, index) => (index === first ? [] : index === second ? [joined] : [note]));
    }
    changed = true;
  }
  return { notes, changed };
}
