import type { SearchEntry } from '@jugaaadi/assistant';
import options from '../../../../docs/options.md?raw';

const clean = (s: string) => s.trim().replaceAll('`', '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replaceAll('**', '');
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');

export function catalogue(): SearchEntry[] {
  const entries: SearchEntry[] = [];
  let group = 'General';
  let section = group;
  let columns: string[] = [];
  let parent = '';
  for (const line of options.split(/\r?\n/)) {
    if (line.startsWith('## ')) group = clean(line.slice(3));
    if (line.startsWith('##')) section = clean(line.replace(/^#+ /, ''));
    if (!line.startsWith('|')) { columns = []; continue; }
    const cells = line.slice(1, line.lastIndexOf('|')).split(/(?<!\\)\|/).map(clean);
    if (!columns.length) { columns = cells; parent = ''; continue; }
    if (cells[0]?.startsWith('---')) continue;
    const nested = group === 'Code only';
    if (nested && cells[0]) parent = cells[0];
    const title = nested ? [parent, cells[1]].filter(Boolean).join(' · ') : cells[0];
    if (!title) continue;
    const detail = [cells.at(-1), ...cells.slice(nested ? 2 : 1, -1).map((value, i) => columns[i + 1] + ' · ' + value)].join(' — ');
    entries.push({ id: 'option-' + entries.length, kind: 'setting', path: [section], title, detail,
      href: 'https://github.com/MateenKhan/assistant/blob/main/docs/options.md#' + slug(section) });
  }
  return entries;
}
