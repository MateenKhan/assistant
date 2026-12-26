import { describe, expect, it } from 'vitest';
import { AI_SETTINGS_DEFAULTS } from '../chat/settings/ai-settings-config';
import { mediaKindOf, mediaKindsOf, mediaReadBy, readsAll } from './media-kinds';

describe('what a model can read', () => {
  it('sorts file types into pictures, pdf files and videos', () => {
    expect(['image/jpeg', 'image/webp', 'application/pdf', 'video/mp4', 'VIDEO/QuickTime', 'video/webm; codecs=vp9'].map(mediaKindOf)).toEqual([
      'picture',
      'picture',
      'pdf',
      'video',
      'video',
      'video',
    ]);
    expect(['text/plain', '', 'application/zip'].map(mediaKindOf)).toEqual([null, null, null]);
    expect(mediaKindsOf(['video/mp4', 'image/png', 'video/webm', 'text/plain'])).toEqual(['picture', 'video']);
  });

  it('offers only Gemini models for a video, in the list that comes with the library', () => {
    const left = AI_SETTINGS_DEFAULTS.providers.flatMap((provider) =>
      AI_SETTINGS_DEFAULTS.keyModels[provider].filter((model) => readsAll(provider, model, ['video'])).map(() => provider),
    );
    expect(new Set(left)).toEqual(new Set(['google']));
  });

  it('offers Gemini, Claude, OpenAI and only the Flash model of DeepSeek for a picture', () => {
    const left = AI_SETTINGS_DEFAULTS.providers.flatMap((provider) =>
      AI_SETTINGS_DEFAULTS.keyModels[provider].filter((model) => readsAll(provider, model, ['picture'])),
    );
    expect(left).toEqual([
      ...AI_SETTINGS_DEFAULTS.keyModels.google,
      ...AI_SETTINGS_DEFAULTS.keyModels.anthropic,
      ...AI_SETTINGS_DEFAULTS.keyModels.openai,
      'deepseek-flash',
    ]);
  });

  it('every model takes a question without files, and an unknown provider reads no files', () => {
    expect(readsAll('deepseek', 'deepseek-v4-pro', [])).toBe(true);
    expect(mediaReadBy('somebody', 'model')).toEqual([]);
  });

  it('the app can correct the table for one model', () => {
    expect(readsAll('anthropic', 'claude-next', ['video'], { 'claude-next': ['picture', 'video'] })).toBe(true);
    expect(readsAll('google', 'gemini-text', ['picture'], { 'gemini-text': [] })).toBe(false);
  });
});
