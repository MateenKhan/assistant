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
export type { ActionApprovals, ApprovalMode, ApprovalRule, ApprovalSession, ApprovalTicket } from './actions/action-approvals';
export { createApprovalSession } from './actions/action-approvals';
export { commandActions, reviewCommands } from './actions/command-actions';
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
export type { ChatMessage, ChatTransport, ChatWireChange, ChatWireFile, SendOptions, TransportReads } from './browser/keys/chat-transport';
export type { KeyVault, KeyVaultSettings, MaskedKey } from './browser/keys/key-vault';
export { createKeyVault } from './browser/keys/key-vault';
export type { KeyCheck, KeyCheckResult, KeyVerdict } from './browser/keys/key-check';
export { createKeyCheck } from './browser/keys/key-check';
export type { CardDevice, OwnKeyActions, OwnKeyTransportSettings } from './browser/keys/own-key-transport';
export { cardMarkdown, createOwnKeyTransport } from './browser/keys/own-key-transport';
export type { Ground, GroundingReply, ServerGroundingSettings } from './browser/transport/server-grounding';
export { createServerGrounding } from './browser/transport/server-grounding';
export type { BrowserModel, BrowserModelFactory, BrowserModelSettings } from './browser/keys/browser-models';
export { createBrowserModels } from './browser/keys/browser-models';
export type { KeyModels, ProviderId } from './browser/keys/providers';
export { KEY_MODELS, PROVIDER_IDS } from './browser/keys/providers';
export type { ModelPick, SavedModels } from './browser/keys/model-choice';
export { modelFor, modelsFor } from './browser/keys/model-choice';
export type { MediaKind, ModelReads } from './media/media-kinds';
export { mediaKindOf, mediaKindsOf, MODEL_READS, readsAll } from './media/media-kinds';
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
  MessageVideo,
  ModelLine,
} from './chat/messages/message-types';
export type { AssistantPanelProps, MessagesView } from './chat/panel/AssistantPanel';
export { AssistantPanel } from './chat/panel/AssistantPanel';
export type { ConversationProblem, ConversationState, ConversationStatus, PanelMessage } from './chat/panel/conversation-store';
export { createConversationStore } from './chat/panel/conversation-store';
export type { AskReason, ConversationOptions, ConversationStep, OutgoingMessage, SentFile } from './chat/panel/conversation-store';
export type {
  ChatFile,
  ChatHead,
  SavedAnswer,
  SavedAttachment,
  SavedChat,
  SavedHistory,
  SavedMessage,
  SavedNote,
  SavedSource,
  SavedSummary,
} from './browser/chats/chat-format';
export { CHAT_FORMAT, CHAT_FORMAT_VERSION } from './browser/chats/chat-format';
export { CHAT_FILE_SCHEMA } from './browser/chats/chat-schema';
export type { ChatBackend, ChatChange, SaveProblem, StoredChat, StoredMessage } from './browser/chats/chat-backend';
export { ChatSaveError, createMemoryBackend } from './browser/chats/chat-backend';
export type { IdbBackendSettings } from './browser/chats/idb-backend';
export { createIdbBackend } from './browser/chats/idb-backend';
export type { ChatInfo, ModelPrice, ModelUse, PriceTable } from './browser/chats/chat-info';
export { chatInfo, plainSummary } from './browser/chats/chat-info';
export type { ExportedFile, ExportKind } from './browser/chats/chat-export';
export { chatMarkdown, exportChats, importChats } from './browser/chats/chat-export';
export type { ReadResult } from './browser/chats/lift-format';
export { readChatFile } from './browser/chats/lift-format';
export type { NamingSettings } from './browser/chats/chat-words';
export { NAMING_DEFAULTS, nameFrom, titleFrom } from './browser/chats/chat-words';
export { safeFileName } from './browser/chats/file-name';
export type { MakePreview, PreviewLimits } from './browser/chats/picture-preview';
export { browserPreview } from './browser/chats/picture-preview';
export type { ChatsSettings, ChatsSettingsInput, Summarise, SummaryRequest } from './browser/chats/chats-settings';
export { CHATS_DEFAULTS, resolveChatsSettings, summaryThrough } from './browser/chats/chats-settings';
export type { Saving } from './browser/chats/save-queue';
export type { ChatHit, SearchOptions } from './browser/chats/chat-search';
export type { ChatsState, ChatUndo, ImportReport } from './browser/chats/chats-store';
export { createChatsStore } from './browser/chats/chats-store';
export { connectChatSync, subscribeChatBatches, type ChatBatch, type ChatBatchOptions, type ChatSyncOptions, type SyncMessage } from './browser/chats/chat-sync';
export { LIBRARY_VERSION } from './library-version';
export type { ComposerMessage, ComposerProps } from './chat/composer/Composer';
export { Composer } from './chat/composer/Composer';
export type { Attachment, ComposerSettings, MentionItem, ModelInfo } from './chat/composer/composer-settings';
export { COMPOSER_DEFAULTS, resolveComposerSettings } from './chat/composer/composer-settings';
export type { ShownKind } from './chat/media/media-kind';
export type { MediaItem, MediaViewerProps } from './chat/media/MediaViewer';
export { MediaViewer } from './chat/media/MediaViewer';
export type { MessageMedia } from './chat/media/message-media';
export { messageMedia } from './chat/media/message-media';
export type { HeaderSource, ServerTransportSettings } from './browser/transport/server-transport';
export { createServerTransport } from './browser/transport/server-transport';
export type { AnswerCard } from './card-data/answer-card';
export type { MakeCardsOptions } from './card-data/made-cards';
export type { RenderCards } from './chat/messages/message-cards';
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
export type { PayWith, CreditMeter, CreditModel, CreditInfo, AiSettingsValue, AiSettingsInput, AiSettingsSection } from './chat/settings/ai-settings-config';
export { PAY_CHOICES, PAY_ALLOWED, READ_ALOUD_WORDS, AI_SETTINGS_DEFAULTS, resolveAiSettings, meterText } from './chat/settings/ai-settings-config';
export { AI_SETTINGS_STORAGE_NAME, useKeptAiSettings } from './chat/settings/use-kept-ai-settings';
export type { VoiceLanguage } from './chat/settings/voice-languages';
export { VOICE_LANGUAGES } from './chat/settings/voice-languages';
export type { ReadOnlyChangesProps } from './chat/changes/ReadOnlyChanges';
export { ReadOnlyChanges } from './chat/changes/ReadOnlyChanges';
export type { PanelLabels, PanelSettings, PanelSettingsInput } from './chat/panel/panel-settings';
export { PANEL_DEFAULTS, PANEL_LABELS, resolvePanelSettings } from './chat/panel/panel-settings';
export type { PanelChangesInput, RenderChanges } from './chat/panel/PanelChanges';

export { ChatResizeHandle, type ChatResizeOptions } from './chat/window/ChatResizeHandle';
export { ProviderLogo, ProviderControl, type ProviderControlInput } from './chat/composer/ProviderControl';
export { providerLimits, type ProviderLimit, type ProviderUsage } from './provider-usage';
export { readSelection, selectionAllows, type ChatSelection, type SelectionInput } from './actions/selection';
export { usePaneSize, type PaneSizeOptions, type PaneHandle, type PaneAxis } from './use-pane-size';
export type { ChatWindowProps, UndoAction } from './chat/window/ChatWindow';
export { ChatWindow } from './chat/window/ChatWindow';
export type { ChatEntry, ChatGroup, ChatGroupName } from './chat/window/chat-entry';
export { groupChats } from './chat/window/chat-entry';
export type { ContextRingProps } from './chat/window/ContextRing';
export { ContextRing } from './chat/window/ContextRing';
export type { WindowInfo } from './chat/window/InfoSheet';
export type { WindowSize } from './chat/window/WindowHeader';
export type {
  ContextRingMode,
  ExportFormat,
  WindowLabels,
  WindowMenuItem,
  WindowSettings,
  WindowSettingsInput,
  WindowWidth,
} from './chat/window/window-settings';
export { WINDOW_DEFAULTS, WINDOW_LABELS, resolveWindowSettings } from './chat/window/window-settings';
export type { DayPart } from './chat/window/day-part';
export type { SavedFile } from './chat/window/save-file';
export { saveFile } from './chat/window/save-file';
export type { PanelWindowInput } from './chat/panel/AssistantPanel';
export type { ResponseFeedback } from './chat/panel/use-panel-window';
export type { PanelChatInfo, PanelChatsState, PanelSaving } from './chat/panel/panel-chats';
export type { MessageActions } from './chat/messages/message-actions';
export type { AnswerActionsProps } from './chat/messages/AnswerActions';
export { AnswerActions } from './chat/messages/AnswerActions';
export type { AnswerAllows, MessageLook } from './chat/messages/message-types';
export { ANSWER_ALLOWS_ALL } from './chat/messages/message-list-settings';
export type { DraftKeeper, LoadMentions } from './chat/composer/composer-settings';
export type { AttachmentsApi, AttachmentSettings } from './chat/composer/use-attachments';
export { useAttachments } from './chat/composer/use-attachments';

export const ASSISTANT_ENTRY = '@jugaaadi/assistant' as const;
export type { ChatFileLimits } from './server/chat/chat-files';
export { CHAT_FILE_DEFAULTS } from './server/chat/chat-files';
export type { LanguageFile, Text, TextByKey, TextDirection, TextValues } from './language/language-file';
export type { Words } from './language/create-words';
export { createWords } from './language/create-words';
export type { LanguageScopeProps } from './language/LanguageScope';
export { LanguageScope } from './language/LanguageScope';
export { CHAT_ENGLISH, chatWords } from './chat-language/chat-language';
export type { KeyProblem } from './browser/keys/key-vault';
export { KeyProblemError } from './browser/keys/key-vault';
