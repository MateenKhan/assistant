export type CompareSettings = {
  combine: boolean;
  target: string;
  labels: CompareLabels;
};

export type CompareLabels = {
  view: string;
  input: string;
  send: string;
  stop: string;
  makeLeader: string;
  isLeader: string;
  combine: string;
  useAnswer: string;
  target: string;
  allModels: string;
  combinedBy: string;
  credits: string;
  status: Readonly<Record<string, string>>;
};

export const ALL_MODELS = 'all';

export const DEFAULT_COMPARE_LABELS: CompareLabels = {
  view: 'Compare models',
  input: 'Message for the models',
  send: 'Send to the chosen models',
  stop: 'Stop every model',
  makeLeader: 'Make this model the leader',
  isLeader: 'This model leads',
  combine: 'The leader writes one answer from all',
  useAnswer: 'Use this answer',
  target: 'Who answers the next message',
  allModels: 'All models',
  combinedBy: 'One answer from all, written by',
  credits: 'credits',
  status: {
    waiting: 'Waiting',
    writing: 'Writing',
    done: '',
    refused: 'Refused',
    failed: 'Could not answer',
    daily_limit: 'daily limit reached',
    monthly_cap: 'monthly limit reached',
    no_credits: 'no credits left',
    limits_unavailable: 'limits unavailable',
  },
};

export const DEFAULT_COMPARE_SETTINGS: CompareSettings = {
  combine: true,
  target: ALL_MODELS,
  labels: DEFAULT_COMPARE_LABELS,
};
