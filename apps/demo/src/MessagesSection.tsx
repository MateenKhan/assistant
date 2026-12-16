import { useState } from 'react';
import { MessageList } from '../../../packages/assistant/src/chat/messages/MessageList';
import type { ChatMessage } from '../../../packages/assistant/src/chat/messages/message-types';
import { ThemeScope } from '../../../packages/assistant/src/theme/ThemeScope';
import { Toggle } from '../../../packages/assistant/src/ui/Toggle';

const DOT_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqLf/DwAEgwH/1dmQWQAAAABJRU5ErkJggg==';

const PASTE = ['Error log from the build', ...Array.from({ length: 16 }, (_, i) => `  at step ${i + 1} (build.ts:${i * 7 + 3})`)].join(
  '\n',
);

const LONG_CODE = Array.from({ length: 26 }, (_, i) => `export const value${i} = computeSomethingRatherLong('${'x'.repeat(i * 4)}', ${i});`).join('\n');

const WIDE_TABLE = [
  '| Part | Width | Height | Depth | Material | Edge band | Finish | Hardware | Notes |',
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- |',
  '| Left side | 560 | 2100 | 18 | Birch plywood | 2 mm ABS | Matt lacquer | Minifix 15 | Drilled both faces |',
  '| Shelf | 528 | 18 | 540 | Birch plywood | 1 mm ABS | Matt lacquer | Shelf pins | Adjustable |',
].join('\n');

export const SAMPLE_MESSAGES: readonly ChatMessage[] = [
  { id: 'u1', kind: 'user', text: 'How do I add a shelf?', images: [{ url: DOT_PNG, name: 'cupboard-photo.png' }] },
  {
    id: 'a1',
    kind: 'assistant',
    text: `Open **Parts** and press *Add*. Use \`shelf\` as the type.\n\n1. Pick the bay\n2. Set the height\n\nSee [the guide](https://example.com/guide). Raw <b>HTML</b> stays text.\n\n${WIDE_TABLE}\n`,
    model: { name: 'Gemini 2.5 Flash', credits: 1 },
  },
  { id: 'n1', kind: 'note', text: 'Gemini was busy, so DeepSeek answered' },
  { id: 'u2', kind: 'user', text: PASTE },
  {
    id: 'a2',
    kind: 'assistant',
    text: `Here is the code:\n\n\`\`\`ts\n${LONG_CODE}\n\`\`\`\n\n\`\`\`sql\nSELECT name FROM parts WHERE depth > 500; -- deep parts\n\`\`\`\n`,
    model: { name: 'DeepSeek V3', credits: 3 },
  },
  { id: 'e1', kind: 'error', text: 'You have used today’s free messages.', code: 'daily_limit', resetsAt: Date.now() + 3_600_000 },
];

export function MessagesSection() {
  const [dark, setDark] = useState(false);
  return (
    <ThemeScope data-testid="messages-demo" mode={dark ? 'dark' : 'light'} className="demo-messages">
      <main className="demo-page">
        <div className="demo-row">
          <span className="demo-row-name">Dark theme</span>
          <Toggle aria-label="Dark theme" data-testid="messages-theme-dark" checked={dark} onChange={setDark} />
        </div>
        <div style={{ height: '70vh', border: '1px solid var(--assistant-line)', borderRadius: 'var(--assistant-radius)' }}>
          <MessageList messages={SAMPLE_MESSAGES} />
        </div>
      </main>
    </ThemeScope>
  );
}
