import { describe, expect, it } from 'vitest';
import { COLOUR_VARIABLES, DEFAULT_ASSISTANT_CONFIG, SHAPE_VARIABLES, resolveAssistantConfig } from './assistant-config';

describe('assistant config defaults', () => {
  it('fills every field when nothing is given', () => {
    expect(resolveAssistantConfig()).toEqual({
      chatAccess: 'signed-in',
      features: { files: false, compare: false, pictures: false, videoEditor: false, chatGPTPlan: false },
      colours: {},
      themeMode: 'auto',
    });
  });

  it('keeps the defaults for fields the caller leaves out', () => {
    const resolved = resolveAssistantConfig({ features: { compare: true }, colours: { accent: '#0a7' } });
    expect(resolved.chatAccess).toBe(DEFAULT_ASSISTANT_CONFIG.chatAccess);
    expect(resolved.features).toEqual({ files: false, compare: true, pictures: false, videoEditor: false, chatGPTPlan: false });
    expect(resolved.colours).toEqual({ accent: '#0a7' });
    expect(resolved.themeMode).toBe('auto');
  });

  it('takes the theme mode the app gives', () => {
    expect(resolveAssistantConfig({ themeMode: 'dark' }).themeMode).toBe('dark');
    expect(resolveAssistantConfig({ themeMode: 'light' }).themeMode).toBe('light');
  });

  it('never changes the shared defaults object', () => {
    const before = structuredClone(DEFAULT_ASSISTANT_CONFIG);
    resolveAssistantConfig({ chatAccess: 'everyone', features: { files: true } }).features.pictures = true;
    expect(DEFAULT_ASSISTANT_CONFIG).toEqual(before);
  });

  it('names one CSS variable per colour and shape role, each unique', () => {
    const names = [...Object.values(COLOUR_VARIABLES), ...Object.values(SHAPE_VARIABLES)];
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) expect(name).toMatch(/^--assistant-[a-z-]+$/);
  });
});
