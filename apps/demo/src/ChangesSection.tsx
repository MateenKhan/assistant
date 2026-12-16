import { useMemo, useRef, useState } from 'react';
import type { Change, Proposal } from '../../../packages/assistant/src/actions/action-types';
import { createApplySession, type ActionHost } from '../../../packages/assistant/src/actions/apply-session';
import { MessageList } from '../../../packages/assistant/src/chat/messages/MessageList';
import type { ChatMessage } from '../../../packages/assistant/src/chat/messages/message-types';
import { ThemeScope } from '../../../packages/assistant/src/theme/ThemeScope';

type Wardrobe = { width: number; height: number; doors: number; drawers: number };
type Field = keyof Wardrobe;
type Token = { field: Field; previous: number };

const START: Wardrobe = { width: 1800, height: 2100, doors: 2, drawers: 2 };

const FIELD_OF: Readonly<Record<string, Field>> = {
  set_width: 'width',
  set_height: 'height',
  set_doors: 'doors',
  set_drawers: 'drawers',
};

const FAILS: Readonly<Record<string, string>> = { add_loft: 'the loft would hit the ceiling' };

function change(id: string, action: string, value: number, label: string, before: string, after: string): Change {
  return { id, action, args: { value }, label, before, after };
}

const LAYOUT: Proposal = {
  changes: [
    change('width', 'set_width', 2400, 'Width', '1800 mm', '2400 mm'),
    change('doors', 'set_doors', 3, 'Doors', '2', '3'),
    change('drawers', 'set_drawers', 4, 'Drawers', '2', '4'),
  ],
  assumptions: ['The wardrobe keeps its depth of 600 mm'],
  openQuestions: ['Should the third door have a mirror?'],
  understoodWithoutAI: true,
};

const LOFT: Proposal = {
  changes: [
    change('height', 'set_height', 2400, 'Height', '2100 mm', '2400 mm'),
    change('loft', 'add_loft', 1, 'Loft above', 'none', '1 loft'),
  ],
  assumptions: [],
  openQuestions: [],
  understoodWithoutAI: false,
};

function describe(wardrobe: Wardrobe): string {
  return `Wardrobe ${wardrobe.width} mm wide, ${wardrobe.height} mm high, ${wardrobe.doors} doors, ${wardrobe.drawers} drawers`;
}

export function ChangesSection() {
  const [wardrobe, setWardrobe] = useState<Wardrobe>(START);
  const [focused, setFocused] = useState('');
  const current = useRef<Wardrobe>(START);

  const messages = useMemo<readonly ChatMessage[]>(() => {
    const write = (next: Wardrobe): void => {
      current.current = next;
      setWardrobe(next);
    };
    const host: ActionHost = {
      apply: async (proposed) => {
        const reason = FAILS[proposed.action];
        if (reason) throw new Error(reason);
        const field = FIELD_OF[proposed.action];
        if (!field) throw new Error(`no such action ${proposed.action}`);
        const token: Token = { field, previous: current.current[field] };
        write({ ...current.current, [field]: Number(proposed.args.value) });
        return token;
      },
      undo: async (raw) => {
        const token = raw as Token;
        write({ ...current.current, [token.field]: token.previous });
      },
    };
    const onFocus = (target: Change): void => setFocused(target.label);
    return [
      { id: 'ask', kind: 'user', text: 'Make the wardrobe wider with three doors and four drawers.' },
      { id: 'layout', kind: 'changes', text: 'Here is what I would change.', changes: { proposal: LAYOUT, session: createApplySession(LAYOUT, host), onFocus } },
      { id: 'ask-loft', kind: 'user', text: 'Make it taller and add a loft.' },
      { id: 'loft', kind: 'changes', text: 'Two more changes.', changes: { proposal: LOFT, session: createApplySession(LOFT, host), onFocus } },
    ];
  }, []);

  return (
    <main className="demo-page" data-testid="changes-page">
      <h1>Proposed changes</h1>
      <ThemeScope data-testid="changes-scope">
        <p className="demo-placeholder" data-testid="wardrobe-text">
          {describe(wardrobe)}
        </p>
        <p className="demo-quiet" data-testid="wardrobe-focus">
          {focused}
        </p>
        <MessageList messages={messages} data-testid="changes-messages" />
      </ThemeScope>
    </main>
  );
}
