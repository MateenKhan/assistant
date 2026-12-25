export type VoiceLanguage = { readonly tag: string; readonly name: string };

export const VOICE_LANGUAGES: readonly VoiceLanguage[] = [
  { tag: 'en-IN', name: 'English (India)' },
  { tag: 'en-GB', name: 'English (UK)' },
  { tag: 'en-US', name: 'English (US)' },
  { tag: 'en-AU', name: 'English (Australia)' },
  { tag: 'hi-IN', name: 'हिन्दी (Hindi)' },
  { tag: 'bn-IN', name: 'বাংলা (Bengali)' },
  { tag: 'gu-IN', name: 'ગુજરાતી (Gujarati)' },
  { tag: 'kn-IN', name: 'ಕನ್ನಡ (Kannada)' },
  { tag: 'ml-IN', name: 'മലയാളം (Malayalam)' },
  { tag: 'mr-IN', name: 'मराठी (Marathi)' },
  { tag: 'ta-IN', name: 'தமிழ் (Tamil)' },
  { tag: 'te-IN', name: 'తెలుగు (Telugu)' },
  { tag: 'ur-IN', name: 'اردو (Urdu)' },
  { tag: 'ar-SA', name: 'العربية (Arabic)' },
  { tag: 'de-DE', name: 'Deutsch (German)' },
  { tag: 'es-ES', name: 'Español, España (Spanish)' },
  { tag: 'es-MX', name: 'Español, México (Spanish)' },
  { tag: 'fr-FR', name: 'Français (French)' },
  { tag: 'id-ID', name: 'Bahasa Indonesia (Indonesian)' },
  { tag: 'it-IT', name: 'Italiano (Italian)' },
  { tag: 'ja-JP', name: '日本語 (Japanese)' },
  { tag: 'ko-KR', name: '한국어 (Korean)' },
  { tag: 'pt-BR', name: 'Português, Brasil (Portuguese)' },
  { tag: 'ru-RU', name: 'Русский (Russian)' },
  { tag: 'tr-TR', name: 'Türkçe (Turkish)' },
  { tag: 'vi-VN', name: 'Tiếng Việt (Vietnamese)' },
  { tag: 'zh-CN', name: '中文, 普通话 (Chinese, Mandarin)' },
];

const NAMES: ReadonlyMap<string, string> = new Map(VOICE_LANGUAGES.map(({ tag, name }) => [tag, name]));

export function languageLabel(code: string): string {
  return code === '' ? 'Browser language' : (NAMES.get(code) ?? code);
}

export function languageChoices(offered: readonly string[], chosen: string): { value: string; label: string }[] {
  const codes = offered.includes(chosen) ? offered : [...offered, chosen];
  return codes.map((code) => ({ value: code, label: languageLabel(code) }));
}
