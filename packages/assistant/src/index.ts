import './styles.css';

export type {
  AssistantConfig,
  ChatAccess,
  ColourRole,
  FeatureName,
  ResolvedAssistantConfig,
} from './config/assistant-config';
export { COLOUR_VARIABLES, DEFAULT_ASSISTANT_CONFIG, resolveAssistantConfig } from './config/assistant-config';

export const ASSISTANT_ENTRY = '@airtajal/assistant' as const;
