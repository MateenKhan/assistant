import { AssistantPanel, type ChatTransport } from '@jugaaadi/assistant';
import '@jugaaadi/assistant/styles.css';

const transport: ChatTransport = {
  async *send(messages) {
    const question = messages.at(-1)?.content ?? '';
    const reply = /hours|open/i.test(question) ? 'Open weekdays, 9 to 5.' : 'Ask about opening hours.';
    yield { type: 'text', delta: reply };
    yield { type: 'done' };
  },
};

export default function Chat() {
  return <AssistantPanel transport={transport} settings={{ voiceOn: false }}
    renderMessages={({ messages }) => messages.map(m => <p key={m.id}>{m.role} · {m.content}</p>)} />;
}
