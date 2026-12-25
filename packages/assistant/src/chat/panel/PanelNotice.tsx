import { useChatWords } from '../../chat-language/use-chat-words';
import { useLanguages } from '../../language/language-context';
import { Icon } from '../../ui/Icon';
import { IconButton, type IconButtonProps } from '../../ui/IconButton';
import { noticeTexts, PANEL_STATES, type PanelNextStep, type PanelStateName } from './panel-states';

export type PanelNoticeProps = {
  state: PanelStateName;
  resetsAt?: string;
  onSignIn?: () => void;
  onOpenSettings?: () => void;
  onRetry: () => void;
  onDismiss: () => void;
  'data-testid': string;
};

type StepButton = Pick<IconButtonProps, 'icon' | 'tone'>;

const STEP_BUTTONS: Readonly<Record<PanelNextStep, StepButton>> = {
  signIn: { icon: 'account', tone: 'accent' },
  openSettings: { icon: 'settings', tone: 'accent' },
  retry: { icon: 'refresh', tone: 'plain' },
  dismiss: { icon: 'close', tone: 'plain' },
};

export function PanelNotice({ state, resetsAt, onSignIn, onOpenSettings, onRetry, onDismiss, 'data-testid': testId }: PanelNoticeProps) {
  const words = useChatWords();
  const locale = useLanguages()[0]?.language;
  const row = PANEL_STATES[state];
  const { title, body } = noticeTexts(state, words, resetsAt, locale);
  const handlers: Readonly<Record<PanelNextStep, (() => void) | undefined>> = {
    signIn: onSignIn,
    openSettings: onOpenSettings,
    retry: onRetry,
    dismiss: onDismiss,
  };
  return (
    <div className="assistant-panel-notice" role="alert" data-testid={testId} data-state={state}>
      <Icon name={row.icon} />
      <div className="assistant-panel-notice-text">
        <p className="assistant-panel-notice-title" data-testid={`${testId}-title`}>
          {title}
        </p>
        <p className="assistant-panel-notice-body" data-testid={`${testId}-body`}>
          {body}
        </p>
      </div>
      <div className="assistant-panel-notice-steps">
        {row.steps.map((step) =>
          handlers[step] ? (
            <IconButton key={step} {...STEP_BUTTONS[step]} aria-label={words.say(`notice.${step}`)} data-testid={`${testId}-${step}`} onPress={handlers[step]} />
          ) : null,
        )}
      </div>
    </div>
  );
}
