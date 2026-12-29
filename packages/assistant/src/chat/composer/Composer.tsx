import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type ClipboardEvent, type KeyboardEvent, type ReactNode } from 'react';
import { readSelection, type ChatSelection, type SelectionInput } from '../../actions/selection';
import { Chip } from '../../ui/Chip';
import { IconButton } from '../../ui/IconButton';
import { appendWords } from './append-words';
import { AttachmentPreviews } from './AttachmentPreviews';
import {
  resolveComposerSettings,
  type Attachment,
  type ComposerSettings,
  type DraftKeeper,
  type LoadMentions,
  type MentionItem,
  type ModelInfo,
} from './composer-settings';
import { kindsTaken } from './file-check';
import { MentionList } from './MentionList';
import { mentionAt, searchMentions } from './mention-query';
import { ProviderControl, ProviderModel, type ProviderControlInput } from './ProviderControl';
import { ModelLine } from './ModelLine';
import type { AttachmentsApi } from './use-attachments';
import { useChatWords } from '../../chat-language/use-chat-words';
import { useVoice } from '../../voice/use-voice';
import { browserVoiceDevices, type VoiceDevices } from '../../voice/voice-devices';
import { readsAloud } from '../../voice/voice-settings';
import { VoiceBox } from '../../voice/VoiceBox';
import './composer.css';
import '../window/window-tokens.css';
import './composer-window.css';

export type ComposerMessage = { selection?: ChatSelection; text: string; attachments: readonly Attachment[]; mentions: readonly MentionItem[] };

export type LastAnswer = { id: string; text: string; done: boolean };

export type ComposerProps = {
  selection?: SelectionInput;
  providerControl?: ProviderControlInput;
  settings: ComposerSettings;
  busy: boolean;
  attachments: AttachmentsApi;
  onSend: (message: ComposerMessage) => void;
  onStop: () => void;
  mentions?: readonly MentionItem[];
  loadMentions?: LoadMentions;
  model?: ModelInfo;
  lastAnswer?: LastAnswer;
  voiceDevices?: VoiceDevices;
  tools?: ReactNode;
  modelChoice?: ReactNode;
  note?: string | null;
  drafts?: DraftKeeper;
  lastQuestion?: () => string | undefined;
  session?: string | object;
  'data-testid': string;
};

function touchKeyboard(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;
}

type Draft = { value: string; caret: number };

const NO_MENTIONS: readonly MentionItem[] = [];

const NO_FILES: readonly Attachment[] = [];

const EMPTY_DRAFT: Draft = { value: '', caret: 0 };

type KeyAction = (event: KeyboardEvent<HTMLTextAreaElement>) => boolean;

export function Composer({
  settings: given,
  selection,
  providerControl,
  busy,
  attachments,
  onSend,
  onStop,
  mentions: givenMentions = NO_MENTIONS,
  loadMentions,
  model,
  lastAnswer,
  voiceDevices,
  tools,
  modelChoice,
  note,
  drafts,
  lastQuestion,
  session,
  'data-testid': testId,
}: ComposerProps) {
  const words = useChatWords();
  const settings = useMemo(() => resolveComposerSettings(given, words), [given, words]);
  const [loaded, setLoaded] = useState<readonly MentionItem[] | null>(null);
  const loading = useRef(false);
  const mentionSource = settings.allowMentions && (givenMentions.length > 0 || loadMentions !== undefined);
  const mentions = settings.allowMentions ? (loaded ?? givenMentions) : NO_MENTIONS;
  const listId = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [draft, setDraftState] = useState<Draft>(() => {
    const kept = drafts?.get(drafts.key) ?? '';
    return kept === '' ? EMPTY_DRAFT : { value: kept, caret: kept.length };
  });
  const draftKey = drafts?.key;
  const shownKey = useRef(draftKey);
  const setDraft = (next: Draft): void => {
    setDraftState(next);
    if (drafts) drafts.set(drafts.key, next.value);
  };
  useEffect(() => {
    if (shownKey.current === draftKey) return;
    shownKey.current = draftKey;
    const kept = drafts?.get(drafts.key) ?? '';
    setDraftState({ value: kept, caret: kept.length });
    setChosen([]);
  }, [draftKey]);
  const [chosen, setChosen] = useState<readonly MentionItem[]>([]);
  const [active, setActive] = useState(0);
  const [closedAt, setClosedAt] = useState(-1);

  const query = mentionSource ? mentionAt(draft.value, draft.caret) : null;
  const wantsList = query !== null;
  useEffect(() => {
    if (!wantsList || !loadMentions || loaded !== null || loading.current) return;
    loading.current = true;
    loadMentions().then(
      (items) => setLoaded(items),
      () => {
        loading.current = false;
      },
    );
  }, [wantsList, loadMentions, loaded]);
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
    setChosen((current) => {
      if (current.some((entry) => entry.id === item.id)) return current;
      const next = [...current, item];
      return settings.maxMentions > 0 ? next.slice(-settings.maxMentions) : next;
    });
    setActive(0);
    requestAnimationFrame(() => field.current?.setSelectionRange(before.length, before.length));
  };

  const sendText = (text: string): void => {
    if (busy || (text === '' && attachments.attachments.length === 0)) return;
    const item = readSelection(selection?.item);
    if (selection && !item) throw new Error('Invalid chat selection');
    onSend({ text, ...(item ? { selection: item } : {}), attachments: attachments.attachments, mentions: chosen });
    setDraft(EMPTY_DRAFT);
    setChosen([]);
    attachments.clear();
  };

  const send = (): void => sendText(draft.value.trim());

  const showDraftEnd = (): void => {
    requestAnimationFrame(() => {
      const element = field.current;
      if (!element) return;
      if (!touchKeyboard() && document.activeElement === document.body) {
        element.focus({ preventScroll: true });
        element.setSelectionRange(element.value.length, element.value.length);
      }
      element.scrollTop = element.scrollHeight;
    });
  };

  const dictation = settings.voiceOn && settings.dictationOnly;
  const [problemClosed, setProblemClosed] = useState(false);
  const devices = useMemo(() => voiceDevices ?? browserVoiceDevices(), [voiceDevices]);
  const voice = useVoice(settings, devices, (spoken) => {
    if (settings.dictationOnly) {
      const value = appendWords(draft.value, spoken);
      setDraft({ value, caret: value.length });
      showDraftEnd();
      return;
    }
    const text = [draft.value.trim(), spoken].filter((part) => part !== '').join(' ');
    if (busy) setDraft({ value: text, caret: text.length });
    else sendText(text);
  });
  const startListening = (): void => {
    setProblemClosed(false);
    voice.listen();
  };
  const sessionKey = draftKey ?? session;
  useLayoutEffect(() => (dictation ? () => voice.cancel() : undefined), [sessionKey, dictation]);
  const readId = useRef(lastAnswer?.done ? lastAnswer.id : '');

  useEffect(() => {
    if (!lastAnswer?.done || lastAnswer.id === readId.current) return;
    readId.current = lastAnswer.id;
    if (!settings.voiceOn || settings.dictationOnly) return;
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
    if (event.key === 'ArrowUp' && draft.value === '' && lastQuestion) {
      const last = lastQuestion();
      if (last) {
        event.preventDefault();
        setDraft({ value: last, caret: last.length });
      }
      return;
    }
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    const plainEnterSends = settings.enterSends && !(settings.enterOnTouch === 'newline' && touchKeyboard());
    const sends = plainEnterSends ? !event.shiftKey : event.ctrlKey || event.metaKey;
    if (!sends) return;
    event.preventDefault();
    send();
  };

  const onChange = (event: ChangeEvent<HTMLTextAreaElement>): void => {
    setDraft({ value: event.target.value, caret: event.target.selectionStart ?? event.target.value.length });
    if (active !== 0) setActive(0);
    if (dictation && voice.problem) setProblemClosed(true);
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const files = Array.from(event.clipboardData.files);
    if (files.length === 0 || !settings.allowFiles) return;
    event.preventDefault();
    attachments.add(files);
  };

  const hasChips = chosen.length > 0 || (settings.look !== 'window' && attachments.attachments.length > 0);
  const windowLook = settings.look === 'window';
  const canMention = settings.showMention && mentionSource;
  const canAttach = settings.showAttach && settings.allowFiles;
  const compactProvider = windowLook && providerControl;
  const choiceInTools = windowLook && !dictation && !compactProvider && modelChoice ? modelChoice : null;
  const hasTools = canAttach || canMention || choiceInTools !== null || (tools !== undefined && tools !== null);
  const nothingToSend = draft.value.trim() === '' && attachments.attachments.length === 0;

  const startMention = (): void => {
    const element = field.current;
    const at = element?.selectionStart ?? draft.value.length;
    const before = draft.value.slice(0, at);
    const gap = before === '' || /\s$/.test(before) ? '' : ' ';
    const value = `${before}${gap}@${draft.value.slice(at)}`;
    const caret = at + gap.length + 1;
    setClosedAt(-1);
    setDraft({ value, caret });
    requestAnimationFrame(() => {
      element?.focus();
      element?.setSelectionRange(caret, caret);
    });
  };

  const onPick = (event: ChangeEvent<HTMLInputElement>): void => {
    attachments.add(Array.from(event.target.files ?? []));
    event.target.value = '';
  };

  return (
    <div
      className="assistant-composer"
      data-look={windowLook ? 'window' : undefined}
      data-dictation={dictation || undefined}
      data-with-provider={!!compactProvider || undefined}
      data-tools={Number(canAttach) + Number(canMention)}
      data-testid={testId}
    >
      {hasChips ? (
        <div className="assistant-composer-chips" data-testid={`${testId}-chips`}>
          {(windowLook ? NO_FILES : attachments.attachments).map((item) => (
            <Chip
              key={item.id}
              label={item.name}
              icon={item.picture ? 'image' : item.video ? 'video' : 'file'}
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
      {voice.problem && !problemClosed ? (
        <p className="assistant-voice-problem" role="status" data-testid={`${testId}-voice-problem`}>
          {words.say(`voice.problem.${voice.problem}`)}
        </p>
      ) : null}
      {attachments.refusals.length ? (
        <ul className="assistant-composer-refusals" role="status" data-testid={`${testId}-refusals`}>
          {attachments.refusals.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      ) : null}
      {attachments.attachments.some((item) => item.showOnly) ? (
        <p className="assistant-composer-note" role="status" data-quiet data-testid={`${testId}-video-note`}>
          {words.say('media.stays-here')}
        </p>
      ) : null}
      {note ? (
        <p className="assistant-composer-note" role="status" data-testid={`${testId}-note`}>
          {note}
        </p>
      ) : null}
      {modelChoice && !compactProvider && choiceInTools === null ? <div className="assistant-composer-model">{modelChoice}</div> : null}
      <div className="assistant-composer-box">
        {windowLook && attachments.attachments.length > 0 ? (
          <AttachmentPreviews
            items={attachments.attachments}
            removeLabel={settings.removeFileLabel}
            data-testid={`${testId}-previews`}
            onRemove={attachments.remove}
          />
        ) : null}
        {listening ? <VoiceBox voice={voice} barEveryMs={settings.barEveryMs} data-testid={`${testId}-voice`} /> : null}
        {selection ? (
            <div className="assistant-composer-selection" role="status" title={selection.item.name}>
              <Chip label={selection.item.name} data-testid={testId + '-selection'} onRemove={() => {
                selection.onClear(selection.item);
                field.current?.focus();
              }} />
            </div>
        ) : null}
        <div className="assistant-composer-field" hidden={listening}>
          {listOpen ? (
            <MentionList id={listId} items={shown} active={active} onChoose={choose} data-testid={`${testId}-mentions`} />
          ) : null}
          <textarea
            ref={field}
            rows={1}
            className="assistant-composer-input"
            aria-label={settings.messageLabel}
            placeholder={settings.placeholder}
            data-testid={`${testId}-input`}
            value={draft.value}
            role={mentionSource ? 'combobox' : undefined}
            aria-expanded={mentionSource ? listOpen : undefined}
            aria-controls={listOpen ? listId : undefined}
            aria-activedescendant={listOpen ? `${listId}-${active}` : undefined}
            onChange={onChange}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
          />
        </div>
        {hasTools ? (
          <div className="assistant-composer-tools" hidden={listening} data-testid={`${testId}-tools`}>
            {canAttach ? (
              <>
                <input
                  ref={picker}
                  type="file"
                  multiple
                  hidden
                  accept={kindsTaken(settings).join(',')}
                  data-testid={`${testId}-attach-input`}
                  onChange={onPick}
                />
                <IconButton icon="attach" aria-label={settings.attachLabel} data-testid={`${testId}-attach`} onPress={() => picker.current?.click()} />
              </>
            ) : null}
            {canMention ? (
              <IconButton icon="mention" aria-label={settings.mentionLabel} data-testid={`${testId}-mention`} onPress={startMention} />
            ) : null}
            {choiceInTools}
            {tools}
          </div>
        ) : null}
        {compactProvider && !listening ? (
          <ProviderModel value={compactProvider} picker={modelChoice} data-testid={testId + '-provider'} />
        ) : null}
        <div className="assistant-composer-actions" hidden={listening} data-idle={nothingToSend || undefined}>
          {voice.phase === 'speaking' ? (
            <IconButton icon="mute" aria-label={settings.stopReadingLabel} data-testid={`${testId}-stop-reading`} onPress={voice.stopSpeaking} />
          ) : null}
          {showMic ? (
            <span className="assistant-composer-mic">
              <IconButton icon="mic" tone="accent" aria-label={settings.micLabel} data-testid={`${testId}-mic`} onPress={startListening} />
            </span>
          ) : null}
          {busy ? (
            <IconButton icon="stop" tone="danger" aria-label={settings.stopLabel} data-testid={`${testId}-stop`} onPress={onStop} />
          ) : (
            <IconButton icon={windowLook ? 'arrow-up' : 'send'} tone="accent" aria-label={settings.sendLabel} data-testid={`${testId}-send`} onPress={send} />
          )}
        </div>
        {providerControl && !windowLook ? <ProviderControl value={providerControl} data-testid={testId + '-provider'} /> : null}
      </div>
      {model && !windowLook ? <ModelLine model={model} creditWord={settings.creditWord} data-testid={`${testId}-model`} /> : null}
    </div>
  );
}
