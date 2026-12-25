export type RecognitionAlternative = { readonly transcript: string; readonly confidence?: number };

export type RecognitionResult = { readonly isFinal: boolean; readonly length: number; readonly [index: number]: RecognitionAlternative };

export type RecognitionResultEvent = {
  readonly resultIndex: number;
  readonly results: { readonly length: number; readonly [index: number]: RecognitionResult };
};

export type RecognitionErrorEvent = { readonly error: string };

export type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: RecognitionResultEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

export type RecognitionMaker = new () => Recognition;

export type AudioContextMaker = new () => AudioContext;

export type VoiceDevices = {
  recognition: RecognitionMaker | null;
  getUserMedia: ((constraints: MediaStreamConstraints) => Promise<MediaStream>) | null;
  audioContext: AudioContextMaker | null;
  synthesis: SpeechSynthesis | null;
  makeUtterance: ((text: string) => SpeechSynthesisUtterance) | null;
};

type VoiceWindow = Window & {
  SpeechRecognition?: RecognitionMaker;
  webkitSpeechRecognition?: RecognitionMaker;
  AudioContext?: AudioContextMaker;
  webkitAudioContext?: AudioContextMaker;
};

export function recognitionRepeatsPhrases(): boolean {
  return typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches === true;
}

export function browserVoiceDevices(): VoiceDevices {
  if (typeof window === 'undefined') {
    return { recognition: null, getUserMedia: null, audioContext: null, synthesis: null, makeUtterance: null };
  }
  const host = window as VoiceWindow;
  const media = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  return {
    recognition: host.SpeechRecognition ?? host.webkitSpeechRecognition ?? null,
    getUserMedia: media?.getUserMedia ? (constraints) => media.getUserMedia(constraints) : null,
    audioContext: host.AudioContext ?? host.webkitAudioContext ?? null,
    synthesis: host.speechSynthesis ?? null,
    makeUtterance: typeof SpeechSynthesisUtterance === 'function' ? (text) => new SpeechSynthesisUtterance(text) : null,
  };
}
