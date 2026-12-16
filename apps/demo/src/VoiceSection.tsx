import { useEffect, useMemo, useRef, useState } from 'react';
import { Composer, type ComposerMessage, type LastAnswer } from '../../../packages/assistant/src/chat/composer/Composer';
import { COMPOSER_DEFAULTS, type ComposerSettings } from '../../../packages/assistant/src/chat/composer/composer-settings';
import { useAttachments } from '../../../packages/assistant/src/chat/composer/use-attachments';
import { ThemeScope } from '../../../packages/assistant/src/theme/ThemeScope';
import { Toggle } from '../../../packages/assistant/src/ui/Toggle';
import { VOICE_PRIVACY_NOTE } from '../../../packages/assistant/src/voice/voice-settings';

const WORD_DELAY_MS = 60;

type Line = { id: string; who: 'you' | 'assistant'; text: string; done: boolean };

function answerTo(question: string): string {
  return `You said: "${question}". A wardrobe two metres wide usually takes three doors, so every door swings clear of the bed.`;
}

export function VoiceSection() {
  const [handsFree, setHandsFree] = useState(false);
  const [readAloud, setReadAloud] = useState(true);
  const [lines, setLines] = useState<readonly Line[]>([]);
  const [busy, setBusy] = useState(false);
  const counter = useRef(0);
  const timers = useRef<number[]>([]);
  const settings = useMemo<ComposerSettings>(
    () => ({ ...COMPOSER_DEFAULTS, handsFree, readAloud: readAloud ? 'always' : 'never' }),
    [handsFree, readAloud],
  );
  const attachments = useAttachments(settings);

  useEffect(() => () => timers.current.forEach((timer) => clearTimeout(timer)), []);

  const send = (message: ComposerMessage): void => {
    counter.current += 1;
    const id = `answer-${counter.current}`;
    const words = answerTo(message.text).split(' ');
    setBusy(true);
    setLines((current) => [
      ...current,
      { id: `ask-${counter.current}`, who: 'you', text: message.text, done: true },
      { id, who: 'assistant', text: '', done: false },
    ]);
    words.forEach((word, index) => {
      const last = index === words.length - 1;
      const timer = window.setTimeout(() => {
        setLines((current) =>
          current.map((line) => (line.id === id ? { ...line, text: `${line.text}${word} `.trimStart(), done: last } : line)),
        );
        if (last) setBusy(false);
      }, WORD_DELAY_MS * (index + 1));
      timers.current.push(timer);
    });
  };

  const answer = [...lines].reverse().find((line) => line.who === 'assistant');
  const lastAnswer: LastAnswer | undefined = answer ? { id: answer.id, text: answer.text.trim(), done: answer.done } : undefined;

  return (
    <main className="demo-page" data-testid="voice-page">
      <h1>Talk to the assistant</h1>
      <p className="demo-note" data-testid="voice-privacy">
        {VOICE_PRIVACY_NOTE}
      </p>
      <div className="demo-row">
        <Toggle aria-label="Hands free" data-testid="voice-hands-free" checked={handsFree} onChange={setHandsFree} />
        <span>Hands free</span>
        <Toggle aria-label="Read answers aloud" data-testid="voice-read-aloud" checked={readAloud} onChange={setReadAloud} />
        <span>Read answers aloud</span>
      </div>
      <ThemeScope data-testid="voice-scope">
        <ol className="demo-lines" data-testid="voice-lines">
          {lines.map((line) => (
            <li key={line.id} data-testid={`voice-line-${line.who}`}>
              {line.text}
            </li>
          ))}
        </ol>
        <Composer
          settings={settings}
          busy={busy}
          attachments={attachments}
          onSend={send}
          onStop={() => undefined}
          lastAnswer={lastAnswer}
          data-testid="voice-composer"
        />
      </ThemeScope>
    </main>
  );
}
