import type { Words } from './create-words';
import type { LanguageFile } from './language-file';

type WithValues<Labels> = { readonly [Name in keyof Labels as Labels[Name] extends string ? never : Name]: (words: Words, key: string) => Labels[Name] };

export function labelsOf<Labels extends object>(part: string, english: LanguageFile, withValues: WithValues<Labels>): (words: Words) => Labels {
  const start = `${part}.`;
  const plain = Object.keys(english.strings)
    .filter((key) => key.startsWith(start))
    .map((key) => key.slice(start.length))
    .filter((name) => !name.includes('.') && !Object.hasOwn(withValues, name));
  const made = new WeakMap<Words, Labels>();
  return (words) => {
    const kept = made.get(words);
    if (kept) return kept;
    const labels: Record<string, unknown> = {};
    for (const name of plain) labels[name] = words.say(`${start}${name}`);
    for (const [name, make] of Object.entries(withValues) as [string, (words: Words, key: string) => unknown][]) labels[name] = make(words, `${start}${name}`);
    made.set(words, labels as Labels);
    return labels as Labels;
  };
}

export function changedOnly<Settings extends object>(given: Partial<Settings>, usual: Readonly<Settings>): Partial<Settings> {
  const changed = Object.entries(given).filter(([name, value]) => value !== undefined && value !== usual[name as keyof Settings]);
  return Object.fromEntries(changed) as Partial<Settings>;
}
