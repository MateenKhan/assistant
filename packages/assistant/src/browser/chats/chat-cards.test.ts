import { describe, expect, it } from 'vitest';
import type { AnswerCard } from '../../card-data/answer-card';
import type { PanelMessage } from '../../chat/panel/conversation-store';
import { chatMarkdown, importChats } from './chat-export';
import { CHAT_FORMAT, type SavedChat } from './chat-format';
import { isShown, panelFromSaved, savedFromPanel } from './chat-record';
import { CHAT_FILE_SCHEMA } from './chat-schema';
import { schemaProblems } from './schema-read';

const CARDS: AnswerCard[] = [{ id: 'shelf', title: { key: 'shelf.title' }, price: { amount: 900, currency: 'INR' }, actions: [{ id: 'show', label: 'Show me' }] }];
const WITH_CARDS: PanelMessage = { id: 'a1', role: 'assistant', content: 'Like this.', at: 5, cards: CARDS };
const CONTEXT = { now: 9, newId: () => 'new', libraryVersion: '0.0.0' };

function chatWith(messages: SavedChat['messages']): SavedChat {
  return {
    id: 'c1',
    name: 'Shelf',
    nameByHand: false,
    title: 'Shelf',
    summary: null,
    topics: [],
    language: null,
    pinned: false,
    createdAt: 1,
    lastUsedAt: 5,
    app: null,
    appVersion: null,
    libraryVersion: '0.0.0',
    notes: [],
    messages,
  };
}

describe('cards in a saved chat', () => {
  it('come back on the answer they were shown under', () => {
    const saved = savedFromPanel(WITH_CARDS, 1);
    expect(saved.answer?.cards).toEqual(CARDS);
    expect(panelFromSaved(saved).cards).toEqual(CARDS);
  });

  it('are left out of the file when an answer has none, and when they were taken off', () => {
    const saved = savedFromPanel(WITH_CARDS, 1);
    expect(savedFromPanel({ id: 'a2', role: 'assistant', content: 'Plain.' }, 1).answer).not.toHaveProperty('cards');
    expect(savedFromPanel({ id: 'a1', role: 'assistant', content: 'Like this.' }, 1, saved).answer).not.toHaveProperty('cards');
    expect(panelFromSaved(savedFromPanel({ id: 'a2', role: 'assistant', content: 'Plain.' }, 1))).not.toHaveProperty('cards');
  });

  it('keep an answer in the chat that has cards and no words', () => {
    expect(isShown(savedFromPanel({ ...WITH_CARDS, content: '' }, 1))).toBe(true);
    expect(isShown(savedFromPanel({ id: 'a2', role: 'assistant', content: '' }, 1))).toBe(false);
  });

  it('are named in the .md export when their title is plain text', () => {
    const named = savedFromPanel({ ...WITH_CARDS, content: '', cards: [...CARDS, { id: 'door', title: 'Change a door' }] }, 1);
    expect(chatMarkdown(chatWith([named]))).toContain('Cards:\n- Change a door\n');
    expect(chatMarkdown(chatWith([savedFromPanel(WITH_CARDS, 1)]))).not.toContain('Cards:');
  });

  it('pass the schema, and a file from before cards is still read', () => {
    const file = { format: CHAT_FORMAT, version: 2, exportedAt: 5, chats: [chatWith([savedFromPanel(WITH_CARDS, 1)])] };
    expect(schemaProblems(CHAT_FILE_SCHEMA, file)).toEqual([]);
    expect(importChats(JSON.stringify(file), CONTEXT).problems).toEqual([]);
    const older = { ...file, version: 1, chats: [chatWith([savedFromPanel({ id: 'a2', role: 'assistant', content: 'Plain.' }, 1)])] };
    const read = importChats(JSON.stringify(older), CONTEXT);
    expect(read.problems).toEqual([]);
    expect(read.chats[0]?.messages[0]?.text).toBe('Plain.');
  });
});
