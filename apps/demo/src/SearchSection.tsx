import { useMemo, useState } from 'react';
import type { ChatTransport } from '../../../packages/assistant/src/browser/keys/chat-transport';
import { AssistantPanel, type MessagesView } from '../../../packages/assistant/src/chat/panel/AssistantPanel';
import type { PanelSearch } from '../../../packages/assistant/src/chat/search/use-panel-search';
import type { SearchEntry } from '../../../packages/assistant/src/search/search-entry';

const RESET_HOURS = 3;

type Row = readonly [id: string, title: string, kind: string, path: readonly string[], keywords?: readonly string[], synonyms?: readonly string[]];

const ROWS: readonly Row[] = [
  ['add-drawer', 'Drawer', 'tool', ['Left menu', 'Add', 'Drawer'], ['box', 'pull out'], ['drawers']],
  ['add-shelf', 'Shelf', 'tool', ['Left menu', 'Add', 'Shelf'], ['board'], ['ledge']],
  ['add-door', 'Door', 'tool', ['Left menu', 'Add', 'Door'], ['front', 'shutter']],
  ['add-sliding-door', 'Sliding door', 'tool', ['Left menu', 'Add', 'Sliding door'], ['track', 'slider']],
  ['add-hanging-rod', 'Hanging rod', 'tool', ['Left menu', 'Add', 'Hanging rod'], ['clothes', 'rail'], ['wardrobe tube']],
  ['add-partition', 'Partition', 'tool', ['Left menu', 'Add', 'Partition'], ['divider', 'bay']],
  ['add-led', 'LED strip', 'tool', ['Left menu', 'Add', 'LED strip'], ['light', 'profile']],
  ['add-handle', 'Handle', 'tool', ['Left menu', 'Add', 'Handle'], ['knob', 'pull']],
  ['add-skirting', 'Plinth', 'tool', ['Left menu', 'Add', 'Plinth'], ['kick board'], ['skirting']],
  ['add-loft', 'Loft', 'tool', ['Left menu', 'Add', 'Loft'], ['top box', 'overhead']],
  ['tool-measure', 'Measure', 'tool', ['Top bar', 'Measure'], ['tape', 'distance']],
  ['tool-split', 'Split bay', 'tool', ['Selection', 'Split bay'], ['divide']],
  ['tool-duplicate', 'Duplicate', 'tool', ['Selection', 'Duplicate'], ['copy']],
  ['tool-undo', 'Undo', 'tool', ['Top bar', 'Undo'], ['back']],
  ['set-width', 'Cupboard width', 'setting', ['Right panel', 'Size', 'Width'], ['size', 'wide']],
  ['set-height', 'Cupboard height', 'setting', ['Right panel', 'Size', 'Height'], ['size', 'tall']],
  ['set-depth', 'Cupboard depth', 'setting', ['Right panel', 'Size', 'Depth'], ['size', 'deep']],
  ['set-board', 'Board thickness', 'setting', ['Right panel', 'Material', 'Board thickness'], ['18 mm', 'ply']],
  ['set-laminate', 'Laminate colour', 'setting', ['Right panel', 'Material', 'Laminate'], ['finish', 'colour', 'color']],
  ['set-edge', 'Edge banding', 'setting', ['Right panel', 'Material', 'Edge banding'], ['tape', 'edge']],
  ['set-units', 'Units', 'setting', ['Settings', 'Units'], ['feet', 'inches', 'millimetres']],
  ['set-theme', 'Dark mode', 'setting', ['Settings', 'Look', 'Dark mode'], ['theme', 'night']],
  ['set-runner', 'Drawer runner length', 'setting', ['Right panel', 'Drawer', 'Runner'], ['channel', 'slide']],
  ['set-hinge', 'Hinge type', 'setting', ['Right panel', 'Door', 'Hinge'], ['soft close', 'overlay']],
  ['how-drawer', 'Add a drawer to a bay', 'steps', ['Help', 'How to'], ['drawer', 'bay']],
  ['how-resize', 'Change the cupboard size', 'steps', ['Help', 'How to'], ['width', 'height', 'resize']],
  ['how-share', 'Share a design', 'steps', ['Help', 'How to'], ['link', 'send']],
  ['how-cutlist', 'Print the cut list', 'steps', ['Help', 'How to'], ['cutting', 'sheet', 'parts']],
  ['how-quote', 'Make a quote', 'steps', ['Help', 'How to'], ['price', 'estimate']],
  ['how-colour', 'Change a colour', 'steps', ['Help', 'How to'], ['laminate', 'finish']],
  ['word-carcass', 'Carcass', 'word', ['Glossary'], ['body', 'box'], ['frame']],
  ['word-minifix', 'Minifix', 'word', ['Glossary'], ['cam lock', 'joint']],
  ['word-dowel', 'Dowel', 'word', ['Glossary'], ['pin', 'joint']],
  ['word-bay', 'Bay', 'word', ['Glossary'], ['section', 'column']],
  ['word-overlay', 'Full overlay', 'word', ['Glossary'], ['door', 'hinge']],
  ['word-ply', 'Plywood', 'word', ['Glossary'], ['board', 'sheet'], ['ply']],
  ['page-designs', 'My designs', 'page', ['Menu', 'My designs'], ['saved', 'projects']],
  ['page-price-book', 'Price book', 'page', ['Menu', 'Price book'], ['rates', 'cost']],
  ['page-account', 'Account', 'page', ['Menu', 'Account'], ['plan', 'sign in']],
  ['page-help', 'Help', 'page', ['Menu', 'Help'], ['support', 'guide']],
];

export const SEARCH_ENTRIES: readonly SearchEntry[] = ROWS.map(([id, title, kind, path, keywords, synonyms]) => ({
  id,
  title,
  kind,
  href: `#/${id}`,
  path,
  ...(keywords ? { keywords } : {}),
  ...(synonyms ? { synonyms } : {}),
}));

function refusingTransport(onCall: () => void): ChatTransport {
  return {
    async *send() {
      onCall();
      yield { type: 'error', code: 'daily_limit', resetsAt: new Date(Date.now() + RESET_HOURS * 3_600_000).toISOString() };
    },
  };
}

function PlainMessages({ messages }: MessagesView) {
  return (
    <ol className="demo-chat-messages" data-testid="demo-chat-messages">
      {messages.map((message) => (
        <li key={message.id} data-testid={`demo-chat-${message.role}`}>
          {message.content}
        </li>
      ))}
    </ol>
  );
}

export function SearchSection() {
  const [calls, setCalls] = useState(0);
  const [opened, setOpened] = useState('');
  const transport = useMemo(() => refusingTransport(() => setCalls((count) => count + 1)), []);
  const search = useMemo<PanelSearch>(
    () => ({
      entries: SEARCH_ENTRIES,
      onOpen: (entry, event) => {
        event.preventDefault();
        setOpened(entry.id);
      },
    }),
    [],
  );
  return (
    <main className="demo-page" data-testid="search-page">
      <output data-testid="demo-transport-calls">{calls}</output>
      <output data-testid="demo-opened">{opened}</output>
      <AssistantPanel transport={transport} renderMessages={PlainMessages} search={search} />
    </main>
  );
}
