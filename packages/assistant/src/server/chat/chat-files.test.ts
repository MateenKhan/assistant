import { describe, expect, it } from 'vitest';
import { withFiles } from './chat-files';

const FILE = { name: 'kitchen.png', mediaType: 'image/png', data: 'YWJj' } as const;

describe('files for the model', () => {
  it('stand behind the words of the last question', () => {
    const messages = withFiles([{ role: 'user', content: 'Which wall?' }], [FILE]);
    expect(messages).toEqual([{ role: 'user', content: [{ type: 'text', text: 'Which wall?' }, { type: 'file', data: 'YWJj', mediaType: 'image/png' }] }]);
  });

  it('go alone when there are no words, because a provider refuses an empty text', () => {
    expect(withFiles([{ role: 'user', content: ' ' }], [FILE])).toEqual([{ role: 'user', content: [{ type: 'file', data: 'YWJj', mediaType: 'image/png' }] }]);
  });
});
