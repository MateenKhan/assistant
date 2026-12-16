export type ChatAccess = 'everyone' | 'signed-in' | 'nobody';

export type FeatureName = 'files' | 'compare' | 'pictures' | 'videoEditor';

export type ColourRole =
  | 'page'
  | 'panel'
  | 'line'
  | 'text'
  | 'quietText'
  | 'accent'
  | 'waiting'
  | 'danger'
  | 'assistant'
  | 'addedLine'
  | 'removedLine'
  | 'codeText'
  | 'codeKeyword'
  | 'codeString'
  | 'codeComment';

export type AssistantConfig = {
  chatAccess?: ChatAccess;
  features?: Partial<Record<FeatureName, boolean>>;
  colours?: Partial<Record<ColourRole, string>>;
};

export type ResolvedAssistantConfig = {
  chatAccess: ChatAccess;
  features: Record<FeatureName, boolean>;
  colours: Partial<Record<ColourRole, string>>;
};

export const COLOUR_VARIABLES: Readonly<Record<ColourRole, string>> = {
  page: '--assistant-page',
  panel: '--assistant-panel',
  line: '--assistant-line',
  text: '--assistant-text',
  quietText: '--assistant-quiet-text',
  accent: '--assistant-accent',
  waiting: '--assistant-waiting',
  danger: '--assistant-danger',
  assistant: '--assistant-assistant',
  addedLine: '--assistant-added-line',
  removedLine: '--assistant-removed-line',
  codeText: '--assistant-code-text',
  codeKeyword: '--assistant-code-keyword',
  codeString: '--assistant-code-string',
  codeComment: '--assistant-code-comment',
};

export const DEFAULT_ASSISTANT_CONFIG: Readonly<ResolvedAssistantConfig> = {
  chatAccess: 'signed-in',
  features: {
    files: false,
    compare: false,
    pictures: false,
    videoEditor: false,
  },
  colours: {},
};

export function resolveAssistantConfig(config: AssistantConfig = {}): ResolvedAssistantConfig {
  return {
    chatAccess: config.chatAccess ?? DEFAULT_ASSISTANT_CONFIG.chatAccess,
    features: { ...DEFAULT_ASSISTANT_CONFIG.features, ...config.features },
    colours: { ...DEFAULT_ASSISTANT_CONFIG.colours, ...config.colours },
  };
}
