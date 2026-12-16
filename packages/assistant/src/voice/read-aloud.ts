import type { VoiceDevices } from './voice-devices';

const MOST_CHUNK_CHARS = 200;

const CLEANERS: readonly (readonly [RegExp, string])[] = [
  [/<[^>]+>/g, ' '],
  [/!\[([^\]]*)\]\([^)]*\)/g, '$1'],
  [/\[([^\]]+)\]\([^)]*\)/g, '$1'],
  [/`([^`]*)`/g, '$1'],
  [/^\s{0,3}#{1,6}\s+/gm, ''],
  [/^\s{0,3}>\s?/gm, ''],
  [/^\s*(?:[-*+]|\d+[.)])\s+/gm, ''],
  [/^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-*:?\s*\|?\s*$/gm, ''],
  [/^\s*(?:[-*_]\s*){3,}$/gm, ''],
  [/\|/g, ', '],
  [/(\*{1,3}|_{1,3}|~~)(\S(?:.*?\S)?)\1/g, '$2'],
];

export function speakableText(markdown: string, codeNote: string): string {
  let text = markdown.replace(/```[\s\S]*?(?:```|$)/g, `\n${codeNote}\n`);
  for (const [pattern, swap] of CLEANERS) text = text.replace(pattern, swap);
  return text
    .split(/\n{2,}/)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter((block) => block !== '')
    .map((block) => (/[.!?:]$/.test(block) ? block : `${block}.`))
    .join(' ');
}

export function chunksOf(text: string, most: number = MOST_CHUNK_CHARS): string[] {
  const sentences = text.match(/[^.!?]+[.!?]*\s*/g) ?? [];
  const chunks: string[] = [];
  let current = '';
  for (const sentence of sentences) {
    if (current !== '' && current.length + sentence.length > most) {
      chunks.push(current.trim());
      current = '';
    }
    current += sentence;
  }
  if (current.trim() !== '') chunks.push(current.trim());
  return chunks;
}

function pickVoice(synthesis: SpeechSynthesis, language: string, name: string): SpeechSynthesisVoice | null {
  const voices = synthesis.getVoices();
  if (name !== '') {
    const named = voices.find((voice) => voice.name === name);
    if (named) return named;
  }
  const base = language.split('-')[0] ?? language;
  return (
    voices.find((voice) => voice.lang === language && voice.localService) ??
    voices.find((voice) => voice.lang === language) ??
    voices.find((voice) => voice.lang.split('-')[0] === base) ??
    null
  );
}

export type ReadAloudOptions = {
  devices: Pick<VoiceDevices, 'synthesis' | 'makeUtterance'>;
  text: string;
  codeNote: string;
  language: string;
  voiceName: string;
  onDone: () => void;
};

export function readAloud(options: ReadAloudOptions): (() => void) | null {
  const { synthesis, makeUtterance } = options.devices;
  if (!synthesis || !makeUtterance) return null;
  const chunks = chunksOf(speakableText(options.text, options.codeNote));
  if (chunks.length === 0) return null;
  let stopped = false;
  const voice = pickVoice(synthesis, options.language, options.voiceName);
  synthesis.cancel();
  chunks.forEach((chunk, index) => {
    const utterance = makeUtterance(chunk);
    utterance.lang = options.language;
    if (voice) utterance.voice = voice;
    if (index === chunks.length - 1) {
      utterance.onend = () => {
        if (!stopped) options.onDone();
      };
    }
    synthesis.speak(utterance);
  });
  return () => {
    stopped = true;
    synthesis.cancel();
  };
}
