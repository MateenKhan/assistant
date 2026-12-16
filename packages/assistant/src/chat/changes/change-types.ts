import type { Change, Proposal } from '../../actions/action-types';
import type { ApplySession, StepFailure } from '../../actions/apply-session';
import type { ChangeCardsSettingsInput } from './change-cards-settings';

export type DisplayStatus = 'waiting' | 'previewing' | 'applied' | 'dismissed' | 'undone' | 'failed';

export type ChangeFocus = (change: Change) => void;

export type ChangesData = {
  readonly proposal: Proposal;
  readonly session: ApplySession;
  readonly settings?: ChangeCardsSettingsInput;
  readonly onFocus?: ChangeFocus;
};

export type FailureNote = {
  readonly failed: StepFailure;
  readonly rolledBack: number;
  readonly rollbackFailed: number;
};
