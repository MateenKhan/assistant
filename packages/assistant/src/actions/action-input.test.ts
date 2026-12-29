import { describe, expect, it } from 'vitest';
import { createConversationStore } from '../chat/panel/conversation-store';
import { actionInputFor } from './action-input';
import { localRecognizer } from './action-recognition';

const selection = { ref: '42', kind: 'document', name: 'Notes', actions: ['move'] };
const rules = [{
  phrases: ['file {item} in {folder}', 'move {item} to {folder}'],
  command: 'move {item} into {folder}',
  values: { item: { this: 'selection' }, folder: { 'Work (A+B)': 'work', personal: 'private' } },
  requiresAction: 'move',
}];
const input = actionInputFor(rules);

describe('host action inputs', () => {
  it('matches complete requests, escaping literal names and normalizing case and spacing', () => {
    expect(input(' File THIS in  Work (A+B)!', selection)).toBe('move selection into work');
    expect(input('move this to personal', selection)).toBe('move selection into private');
  });
  it('leaves unconfigured values, multiple actions and questions intact', () => {
    for (const text of ['move this to home', 'move this to personal and share it', 'move this to personal?', 'do not move this to personal']) {
      expect(input(text, selection)).toBe(text);
    }
  });
  it('requires the configured permission on the current selection', () => {
    const text = 'move this to personal';
    expect(input(text)).toBe(text);
    expect(input(text, { ...selection, actions: [] })).toBe(text);
  });
  it('copies declared decimal slots verbatim and leaves malformed values for the host', () => {
    const count = actionInputFor([{
      phrases: ['{amount} units please'], numbers: ['amount'], command: 'set units {amount}',
    }]);
    expect(count('12.50 units please।')).toBe('set units 12.50');
    for (const value of ['-1', '12.3.4', '1e4', '3 or 5', '1,200']) {
      const text = value + ' units please';
      expect(count(text)).toBe(text);
    }
    expect(() => actionInputFor([{ ...rules[0]!, numbers: ['item'] }])).toThrow();
  });
  it('accepts configured wrappers and keeps exact values out of spelling corrections', () => {
    const read = localRecognizer(text => text.startsWith('move selection') ? text : null, [{
      ...rules[0]!, prefixes: ['please', 'if possible'], suffixes: ['thanks'],
    }], { fuzzy: { exactSlots: ['folder'] } });
    expect(read('Please, move this to personal, thanks!', selection)).toBe('move selection into private');
    expect(read('If possible moev this to personal', selection)).toBe('move selection into private');
    expect(read('Please move this to personla', selection)).toBeNull();
    expect(read('Please do not move this to personal', selection)).toBeNull();
    expect(read('Please move this to personal?', selection)).toBeNull();
    expect(read('Please move this to personal')).toBeNull();
  });
  it('accepts only registered request openings for polite questions', () => {
    const read = localRecognizer(text => text.startsWith('move selection') ? text : null, [{
      ...rules[0]!, requestOpenings: ['could you'], prefixes: ['please'],
    }], { fuzzy: { recoverMissingLetter: true, minLength: 4, exactSlots: ['folder'] } });
    expect(read('Could you please mve this to personal?', selection)).toBe('move selection into private');
    expect(read('Could you please move this to personal?', selection)).toBe('move selection into private');
    expect(read('Could you move this to personal?', undefined)).toBeNull();
    for (const text of ['move this to personal?', 'Could you not move this to personal?',
      'How do I move this to personal?', 'Could you move this to personl?', 'Could you? move this to personal?']) {
      expect(read(text, selection)).toBeNull();
    }
  });

  it('matches swapped clusters and omitted letters, rejecting ambiguous destinations', () => {
    const read = localRecognizer(text => text.startsWith('done ') ? text : null, [{
      phrases: ['{verb} {target}', '{verb} to {target}'],
      values: { verb: { भेजिए: 'send', share: 'send', spare: 'send' }, target: { home: 'home', made: 'made', mate: 'mate' } },
      command: 'done {target}',
    }], { fuzzy: { minLength: 4, recoverMissingLetter: true } });
    expect(read('जिभेए home')).toBe('done home');
    expect(read('भेए home')).toBe('done home');
    expect(read('sare home')).toBe('done home');
    expect(read('share mae')).toBeNull();
  });

  it('rejects missing slot declarations', () => {
    expect(() => actionInputFor([{ phrases: ['pin {item}'], command: 'pin' }])).toThrow();
    expect(() => actionInputFor([{ phrases: ['pin'], command: 'pin {item}' }])).toThrow();
  });
  it('shows and sends original text if the local parser cannot propose an action', async () => {
    const text = 'file this in personal';
    const seen: string[] = [];
    const store = createConversationStore({
      async *send(messages) {
        seen.push(messages.at(-1)!.content);
        yield { type: 'done' };
      },
    }, {
      actionInputs: rules,
      parseWithoutAI: (content) => { seen.push(content); return null; },
    });
    await store.getState().send({ text, selection });
    expect(seen).toEqual(['move selection into private', text]);
    expect(store.getState().messages[0]?.content).toBe(text);
  });
});
