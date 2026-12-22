import './styles.css';

export type {
  AssistantConfig,
  ChatAccess,
  ColourRole,
  FeatureName,
  ResolvedAssistantConfig,
} from './config/assistant-config';
export { COLOUR_VARIABLES, DEFAULT_ASSISTANT_CONFIG, resolveAssistantConfig } from './config/assistant-config';
export type {
  ActionArgs,
  ActionRow,
  ActionSettings,
  Change,
  JsonSchema,
  Proposal,
  Refusal,
  ToolCall,
} from './actions/action-types';
export { ACTION_DEFAULTS } from './actions/action-types';
export { ActionSetupError, checkActionRows } from './actions/action-rows';
export type { ActionHost, ApplyReport, ApplySession, ChangeStatus, UndoToken } from './actions/apply-session';
export { createApplySession } from './actions/apply-session';
export type { AskModel, ModelReply, ParseWithoutAI, RunRequest, RunResult } from './actions/run-actions';
export { runActions } from './actions/run-actions';
export { renderActionsPrompt } from './actions/prompt-section';
export { actionToolSet } from './actions/tool-set';
export type { ThemeScopeProps } from './theme/ThemeScope';
export { ThemeScope } from './theme/ThemeScope';
export type { ThemeOptions, ThemeShade } from './theme/apply-theme';
export { applyTheme, themeVariables } from './theme/apply-theme';
export type { ThemeValues } from './theme/theme-values';
export { DARK_THEME, LIGHT_THEME } from './theme/theme-values';
export type { ChipProps } from './ui/Chip';
export { Chip } from './ui/Chip';
export type { IconProps } from './ui/Icon';
export { Icon } from './ui/Icon';
export type { IconButtonProps } from './ui/IconButton';
export { IconButton } from './ui/IconButton';
export type { PickerProps } from './ui/Picker';
export { Picker } from './ui/Picker';
export type { ToggleProps } from './ui/Toggle';
export { Toggle } from './ui/Toggle';
export type { TooltipProps } from './ui/Tooltip';
export { Tooltip } from './ui/Tooltip';
export type { IconName } from './ui/icon-paths';
export { ICON_NAMES } from './ui/icon-paths';
export type { ChatMessage, ChatTransport, SendOptions } from './browser/keys/chat-transport';
export type { KeyVault, KeyVaultSettings, MaskedKey } from './browser/keys/key-vault';
export { createKeyVault } from './browser/keys/key-vault';
export type { KeyCheck, KeyCheckResult, KeyVerdict } from './browser/keys/key-check';
export { createKeyCheck } from './browser/keys/key-check';
export type { CardDevice, OwnKeyTransportSettings } from './browser/keys/own-key-transport';
export { cardMarkdown, createOwnKeyTransport } from './browser/keys/own-key-transport';
export type { Ground, GroundingReply, ServerGroundingSettings } from './browser/transport/server-grounding';
export { createServerGrounding } from './browser/transport/server-grounding';
export type { BrowserModel, BrowserModelFactory, BrowserModelSettings } from './browser/keys/browser-models';
export { createBrowserModels } from './browser/keys/browser-models';
export { PROVIDER_IDS } from './browser/keys/providers';
export type { MessageListProps } from './chat/messages/MessageList';
export { MessageList } from './chat/messages/MessageList';
export type { MessageListSettingsInput } from './chat/messages/message-list-settings';
export { MESSAGE_LIST_DEFAULTS, MESSAGE_LIST_LABELS, resolveMessageListSettings } from './chat/messages/message-list-settings';
export type {
  ChatMessage as ListMessage,
  ClipboardWriter,
  CodeFormatter,
  MessageImage,
  MessageKind,
  MessageListLabels,
  MessageListSettings,
  ModelLine,
} from './chat/messages/message-types';
export type { AssistantPanelProps, MessagesView } from './chat/panel/AssistantPanel';
export { AssistantPanel } from './chat/panel/AssistantPanel';
export type { ConversationProblem, ConversationState, ConversationStatus, PanelMessage } from './chat/panel/conversation-store';
export { createConversationStore } from './chat/panel/conversation-store';
export type { ComposerMessage, ComposerProps } from './chat/composer/Composer';
export { Composer } from './chat/composer/Composer';
export type { Attachment, ComposerSettings, MentionItem, ModelInfo } from './chat/composer/composer-settings';
export { COMPOSER_DEFAULTS } from './chat/composer/composer-settings';
export type { HeaderSource, ServerTransportSettings } from './browser/transport/server-transport';
export { createServerTransport } from './browser/transport/server-transport';
export type {
  ChatAbout,
  ChatCard,
  ChatErrorCode,
  ChatEvent,
  ChatHistorySent,
  ChatNote,
  ChatNotePage,
  ChatTurnEvent,
  ChatUsageDetails,
} from './chat-events';
export type { ReadQuestionOptions } from './question/read-question';
export type { LastAnswer } from './chat/composer/Composer';
export type { SearchEntry, SearchKind, SearchOutcome } from './search/search-entry';
export { SEARCH_KINDS, buildSearchIndex, searchEntries } from './search/search-entry';
export { cardsToEntries } from './search/cards-to-entries';
export type { MatchRange, MatchTier, Ranked } from './search/rank';
export { rankSearch } from './search/rank';
export type { OpenEntry, SearchResultsProps } from './chat/search/SearchResults';
export { SearchResults } from './chat/search/SearchResults';
export type { SearchLabels, SearchSettings, SearchSettingsInput } from './chat/search/search-settings';
export { SEARCH_DEFAULTS, resolveSearchSettings } from './chat/search/search-settings';
export type { SpeechInput, SpeechInputOptions, VoiceProblem } from './voice/speech-input';
export { VOICE_PROBLEM_TEXT, createSpeechInput } from './voice/speech-input';
export type { ReadAloudOptions } from './voice/read-aloud';
export { readAloud, speakableText } from './voice/read-aloud';
export type { VoiceSettings, ReadAloudMode } from './voice/voice-settings';
export { VOICE_DEFAULTS, VOICE_PRIVACY_NOTE } from './voice/voice-settings';
export type { VoiceDevices } from './voice/voice-devices';
export { browserVoiceDevices } from './voice/voice-devices';
export type { ChangeCardsProps } from './chat/changes/ChangeCards';
export { ChangeCards } from './chat/changes/ChangeCards';
export type { ChangesMessageProps } from './chat/changes/ChangesMessage';
export { ChangesMessage } from './chat/changes/ChangesMessage';
export type { ChangeCardsLabels, ChangeCardsSettings, ChangeCardsSettingsInput, ChangeLayout } from './chat/changes/change-cards-settings';
export { CHANGE_CARDS_DEFAULTS, CHANGE_CARDS_LABELS, resolveChangeCardsSettings } from './chat/changes/change-cards-settings';
export type { ChangeFocus, ChangesData, DisplayStatus, FailureNote } from './chat/changes/change-types';
export type { AiSettingsProps } from './chat/settings/AiSettings';
export { AiSettings } from './chat/settings/AiSettings';
export type { PayWith, CreditMeter, CreditModel, CreditInfo, AiSettingsValue, AiSettingsInput } from './chat/settings/ai-settings-config';
export { PAY_CHOICES, PAY_ALLOWED, READ_ALOUD_WORDS, AI_SETTINGS_DEFAULTS, resolveAiSettings, meterText } from './chat/settings/ai-settings-config';
export type { ReadOnlyChangesProps } from './chat/changes/ReadOnlyChanges';
export { ReadOnlyChanges } from './chat/changes/ReadOnlyChanges';
export type { PanelLabels, PanelSettings, PanelSettingsInput } from './chat/panel/panel-settings';
export { PANEL_DEFAULTS, PANEL_LABELS, resolvePanelSettings } from './chat/panel/panel-settings';
export type { PanelChangesInput, RenderChanges } from './chat/panel/PanelChanges';

export const ASSISTANT_ENTRY = '@jugaaadi/assistant' as const;
export type { ChatFileLimits } from './server/chat/chat-files';
export { CHAT_FILE_DEFAULTS } from './server/chat/chat-files';
