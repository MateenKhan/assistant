import { describe, expect, it } from 'vitest';
import { messageMedia } from './message-media';

describe('the files of a question, ready for the message list', () => {
  it('are pictures and videos in the order they were added, a kept small picture included', () => {
    expect(
      messageMedia([
        { name: 'a.png', size: 1, type: 'image/png', previewUrl: 'blob:a' },
        { name: 'b.mp4', size: 1, type: 'video/mp4', previewUrl: 'blob:b' },
        { name: 'c.jpg', size: 1, preview: 'data:image/jpeg;base64,AA==' },
        { name: 'd.pdf', size: 1, type: 'application/pdf' },
      ]),
    ).toEqual({
      images: [
        { name: 'a.png', url: 'blob:a' },
        { name: 'c.jpg', url: 'data:image/jpeg;base64,AA==' },
        { name: 'd.pdf', url: '' },
      ],
      videos: [{ name: 'b.mp4', url: 'blob:b' }],
    });
  });

  it('are nothing for a question without files', () => {
    expect(messageMedia(undefined)).toEqual({});
    expect(messageMedia([])).toEqual({});
  });
});
