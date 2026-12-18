import { Icon } from '../../ui/Icon';
import { IconButton, type IconButtonProps } from '../../ui/IconButton';
import { PANEL_STATES, type PanelNextStep, type PanelStateName } from './panel-states';

export type PanelNoticeProps = {
  state: PanelStateName;
  resetsAt?: string;
  onSignIn?: () => void;
  onOpenSettings?: () => void;
  onRetry: () => void;
  onDismiss: () => void;
  'data-testid': string;
};

type StepButton = Pick<IconButtonProps, 'icon' | 'aria-label' | 'tone'>;

const STEP_BUTTONS: Readonly<Record<PanelNextStep, StepButton>> = {
  signIn: { icon: 'account', 'aria-label': 'Sign in', tone: 'accent' },
  openSettings: { icon: 'settings', 'aria-label': 'Open AI settings', tone: 'accent' },
  retry: { icon: 'refresh', 'aria-label': 'Try again', tone: 'plain' },
  dismiss: { icon: 'close', 'aria-label': 'Dismiss', tone: 'plain' },
};

export function PanelNotice({ state, resetsAt, onSignIn, onOpenSettings, onRetry, onDismiss, 'data-testid': testId }: PanelNoticeProps) {
  const row = PANEL_STATES[state];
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
          {row.title}
        </p>
        <p className="assistant-panel-notice-body" data-testid={`${testId}-body`}>
          {row.body(resetsAt)}
        </p>
      </div>
      <div className="assistant-panel-notice-steps">
        {row.steps.map((step) =>
          handlers[step] ? (
            <IconButton key={step} {...STEP_BUTTONS[step]} data-testid={`${testId}-${step}`} onPress={handlers[step]} />
          ) : null,
        )}
      </div>
    </div>
  );
}
