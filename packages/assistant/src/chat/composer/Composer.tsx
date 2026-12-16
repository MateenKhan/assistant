import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Chip } from '../../ui/Chip';
import { IconButton } from '../../ui/IconButton';
import type { Attachment, ComposerSettings, MentionItem, ModelInfo } from './composer-settings';
import { MentionList } from './MentionList';
import { mentionAt, searchMentions } from './mention-query';
import { ModelLine } from './ModelLine';
import type { AttachmentsApi } from './use-attachments';
import { VOICE_PROBLEM_TEXT } from '../../voice/speech-input';
import { useVoice } from '../../voice/use-voice';
import { browserVoiceDevices, type VoiceDevices } from '../../voice/voice-devices';
import { readsAloud } from '../../voice/voice-settings';
import { VoiceBox } from '../../voice/VoiceBox';
import './composer.css';

export type ComposerMessage = { text: string; attachments: readonly Attachment[]; mentions: readonly MentionItem[] };

export type LastAnswer = { id: string; text: string; done: boolean };

export type ComposerProps = {
  settings: ComposerSettings;
  busy: boolean;
  attachments: AttachmentsApi;
  onSend: (message: ComposerMessage) => void;
  onStop: () => void;
  mentions?: readonly MentionItem[];
  model?: ModelInfo;
  lastAnswer?: LastAnswer;
  voiceDevices?: VoiceDevices;
  'data-testid': string;
};

type Draft = { value: string; caret: number };

const EMPTY_DRAFT: Draft = { value: '', caret: 0 };

type KeyAction = (event: KeyboardEvent<HTMLTextAreaElement>) => boolean;

export function Composer({
  settings,
  busy,
  attachments,
  onSend,
  onStop,
  mentions = [],
  model,
  lastAnswer,
  voiceDevices,
  'data-testid': testId,
}: ComposerProps) {
  const listId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [chosen, setChosen] = useState<readonly MentionItem[]>([]);
  const [active, setActive] = useState(0);
  const [closedAt, setClosedAt] = useState(-1);

  const query = mentions.length ? mentionAt(draft.value, draft.caret) : null;
  const open = query !== null && query.start !== closedAt;
  const shown = useMemo(
    () => (open && query ? searchMentions(mentions, query.query, settings.mentionLimit) : []),
    [open, query?.query, mentions, settings.mentionLimit],
  );
  const listOpen = shown.length > 0;

  useLayoutEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = 'auto';
    const line = Number.parseFloat(getComputedStyle(element).lineHeight) || 20;
    element.style.height = `${Math.min(element.scrollHeight, line * settings.maxRows + 16)}px`;
  }, [draft.value, settings.maxRows]);

  const choose = (item: MentionItem): void => {
    if (!query) return;
    const before = draft.value.slice(0, query.start);
    const after = draft.value.slice(draft.caret);
    setDraft({ value: before + after, caret: before.length });
    setChosen((current) => (current.some((entry) => entry.id === item.id) ? current : [...current, item]));
    setActive(0);
    requestAnimationFrame(() => field.current?.setSelectionRange(before.length, before.length));
  };

  const sendText = (text: string): void => {
    if (busy || (text === '' && attachments.attachments.length === 0)) return;
    onSend({ text, attachments: attachments.attachments, mentions: chosen });
    setDraft(EMPTY_DRAFT);
    setChosen([]);
    attachments.clear();
  };

  const send = (): void => sendText(draft.value.trim());

  const devices = useMemo(() => voiceDevices ?? browserVoiceDevices(), [voiceDevices]);
  const voice = useVoice(settings, devices, (spoken) => {
    const text = [draft.value.trim(), spoken].filter((part) => part !== '').join(' ');
    if (busy) setDraft({ value: text, caret: text.length });
    else sendText(text);
  });
  const readId = useRef(lastAnswer?.done ? lastAnswer.id : '');

  useEffect(() => {
    if (!lastAnswer?.done || lastAnswer.id === readId.current) return;
    readId.current = lastAnswer.id;
    if (!settings.voiceOn) return;
    const listenAgain = settings.handsFree ? voice.listen : undefined;
    if (readsAloud(settings)) voice.speak(lastAnswer.text, listenAgain);
    else listenAgain?.();
  }, [lastAnswer?.id, lastAnswer?.done]);

  const showMic = settings.voiceOn && (voice.supported || !settings.hideMicWhenUnsupported);
  const listening = voice.phase === 'listening';

  const listKeys: Readonly<Record<string, KeyAction>> = {
    ArrowDown: () => (setActive((active + 1) % shown.length), true),
    ArrowUp: () => (setActive((active - 1 + shown.length) % shown.length), true),
    Enter: () => {
      const item = shown[active];
      if (item) choose(item);
      return true;
    },
    Tab: () => {
      const item = shown[active];
      if (item) choose(item);
      return true;
    },
    Escape: () => (setClosedAt(query?.start ?? -1), true),
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (listOpen && listKeys[event.key]?.(event)) {
      event.preventDefault();
      return;
    }
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    const sends = settings.enterSends ? !event.shiftKey : event.ctrlKey || event.metaKey;
    if (!sends) return;
    event.preventDefault();
    send();
  };

  const onChange = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    setDraft({ value: event.target.value, caret: event.target.selectionStart ?? event.target.value.length });
    if (active !== 0) setActive(0);
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const files = Array.from(event.clipboardData.files);
    if (files.length === 0) return;
    event.preventDefault();
    attachments.add(files);
  };

  const hasChips = chosen.length > 0 || attachments.attachments.length > 0;

  return (
    <div className="assistant-composer" data-testid={testId}>
      {hasChips ? (
        <div className="assistant-composer-chips" data-testid={`${testId}-chips`}>
          {attachments.attachments.map((item) => (
            <Chip
              key={item.id}
              label={item.name}
              icon={item.picture ? 'image' : 'file'}
              data-testid={`${testId}-file-${item.id}`}
              onRemove={() => attachments.remove(item.id)}
            />
          ))}
          {chosen.map((item) => (
            <Chip
              key={item.id}
              label={item.name}
              icon="mention"
              data-testid={`${testId}-mention-${item.id}`}
              onRemove={() => setChosen((current) => current.filter((entry) => entry.id !== item.id))}
            />
          ))}
        </div>
      ) : null}
      {voice.problem ? (
        <p className="assistant-voice-problem" role="status" data-testid={`${testId}-voice-problem`}>
          {VOICE_PROBLEM_TEXT[voice.problem]}
        </p>
      ) : null}
      {attachments.refusals.length ? (
        <ul className="assistant-composer-refusals" role="status" data-testid={`${testId}-refusals`}>
          {attachments.refusals.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : null}
      <div className="assistant-composer-box">
        {listening ? <VoiceBox voice={voice} barEveryMs={settings.barEveryMs} data-testid={`${testId}-voice`} /> : null}
        <div className="assistant-composer-field" hidden={listening}>
          {listOpen ? (
            <MentionList id={listId} items={shown} active={active} onChoose={choose} data-testid={`${testId}-mentions`} />
          ) : null}
          <textarea
            ref={field}
            rows={1}
            className="assistant-composer-input"
            aria-label="Message"
            placeholder={settings.placeholder}
            data-testid={`${testId}-input`}
            value={draft.value}
            role={mentions.length ? 'combobox' : undefined}
            aria-expanded={mentions.length ? listOpen : undefined}
            aria-controls={listOpen ? listId : undefined}
            aria-activedescendant={listOpen ? `${listId}-${active}` : undefined}
            onChange={onChange}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
          />
        </div>
        <div className="assistant-composer-actions" hidden={listening}>
          {voice.phase === 'speaking' ? (
            <IconButton icon="mute" aria-label="Stop reading aloud" data-testid={`${testId}-stop-reading`} onPress={voice.stopSpeaking} />
          ) : null}
          {showMic ? (
            <span className="assistant-composer-mic">
              <IconButton icon="mic" tone="accent" aria-label="Speak your message" data-testid={`${testId}-mic`} onPress={voice.listen} />
            </span>
          ) : null}
          {busy ? (
            <IconButton icon="stop" tone="danger" aria-label="Stop the answer" data-testid={`${testId}-stop`} onPress={onStop} />
          ) : (
            <IconButton icon="send" tone="accent" aria-label="Send" data-testid={`${testId}-send`} onPress={send} />
          )}
        </div>
      </div>
      {model ? <ModelLine model={model} creditWord={settings.creditWord} data-testid={`${testId}-model`} /> : null}
    </div>
  );
}
