import type { LanguageFile } from '@jugaaadi/assistant/cards';
import assistantHindi from '@jugaaadi/assistant/languages/hi.json';
import english from './demo.en.json';
import hindi from './demo.hi.json';
import urdu from './demo.ur.json';

export const DEMO_ENGLISH: LanguageFile = english;

export const DEMO_LANGUAGES: Readonly<Record<string, readonly LanguageFile[]>> = {
  en: [english],
  hi: [hindi, assistantHindi, english],
  ur: [urdu, english],
};

const asked = new URLSearchParams(window.location.search).get('lang');

export const ADDRESS_LANGUAGE: string | null = asked !== null && Object.hasOwn(DEMO_LANGUAGES, asked) ? asked : null;
