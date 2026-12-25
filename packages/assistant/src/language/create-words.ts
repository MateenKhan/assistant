import type { LanguageFile, Text, TextDirection, TextValues } from './language-file';

export type Words = {
  readonly language: string;
  readonly direction: TextDirection;
  readonly say: (key: string, values?: TextValues) => string;
  readonly count: (key: string, count: number, values?: TextValues) => string;
  readonly text: (text: Text) => string;
};

const PLACE = /\{([\w-]+)\}/g;
const MOST_DECIMALS = 6;
const RIGHT_TO_LEFT = new Set(['ar', 'dv', 'fa', 'he', 'ks', 'ps', 'sd', 'ug', 'ur', 'yi']);

function shownValue(value: string | number, language: string): string {
  if (typeof value === 'string') return value;
  try {
    return new Intl.NumberFormat(language, { maximumFractionDigits: MOST_DECIMALS }).format(value);
  } catch {
    return String(value);
  }
}

export function fillText(template: string, values: TextValues, language: string): string {
  return template.replace(PLACE, (place, name: string) => {
    const value = Object.hasOwn(values, name) ? values[name] : undefined;
    return value === undefined ? place : shownValue(value, language);
  });
}

export function directionOf(file: Pick<LanguageFile, 'language' | 'direction'>): TextDirection {
  if (file.direction === 'rtl' || file.direction === 'ltr') return file.direction;
  const [name = '', script] = file.language.toLowerCase().split('-');
  return RIGHT_TO_LEFT.has(name) && script !== 'latn' ? 'rtl' : 'ltr';
}

function pluralForms(language: string, key: string, count: number): string[] {
  let form = 'other';
  try {
    form = new Intl.PluralRules(language).select(count);
  } catch {
    form = count === 1 ? 'one' : 'other';
  }
  return [...(count === 0 ? [`${key}.zero`] : []), `${key}.${form}`, `${key}.other`, key];
}

function stringIn(file: LanguageFile, key: string): string | undefined {
  return Object.hasOwn(file.strings, key) ? file.strings[key] : undefined;
}

export function createWords(files: readonly LanguageFile[], fallback: LanguageFile): Words {
  const all = [...files, fallback];
  const first = all[0]!;

  const find = (keysOf: (file: LanguageFile) => readonly string[], values: TextValues): string | null => {
    for (const file of all) {
      for (const key of keysOf(file)) {
        const found = stringIn(file, key);
        if (found !== undefined) return fillText(found, values, file.language);
      }
    }
    return null;
  };

  const say = (key: string, values: TextValues = {}): string => find(() => [key], values) ?? key;

  return {
    language: first.language,
    direction: directionOf(first),
    say,
    count: (key, count, values = {}) => find((file) => pluralForms(file.language, key, count), { count, ...values }) ?? key,
    text: (text) => (typeof text === 'string' ? text : say(text.key, text.values)),
  };
}
