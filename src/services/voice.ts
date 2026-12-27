export interface VoiceCapabilities {
  speechRecognition: boolean;
  speechSynthesis: boolean;
  mediaRecorder: boolean;
  preferredAudioMime: string;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechRecognitionEventLike) => void) | null;
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function getPreferredAudioMime(): string {
  if (typeof MediaRecorder === 'undefined' || !MediaRecorder.isTypeSupported) return '';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m)) ?? '';
}

export function getVoiceCapabilities(): VoiceCapabilities {
  const hasMic = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
  return {
    speechRecognition: !!getSpeechRecognitionCtor(),
    speechSynthesis: typeof window !== 'undefined' && 'speechSynthesis' in window,
    mediaRecorder: typeof window !== 'undefined' && 'MediaRecorder' in window && hasMic,
    preferredAudioMime: getPreferredAudioMime(),
  };
}

export function createSpeechRecognizer(options: {
  lang?: string;
  continuous?: boolean;
  interimResults?: boolean;
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}): SpeechRecognitionInstance | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) return null;

  const rec = new Ctor();
  rec.lang = options.lang ?? 'en-IN';
  rec.continuous = options.continuous ?? false;
  rec.interimResults = options.interimResults ?? true;

  rec.onresult = (event) => {
    let interim = '';
    let finalText = '';
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      const transcript = res[0]?.transcript ?? '';
      if (res.isFinal) {
        finalText += transcript;
      } else {
        interim += transcript;
      }
    }
    if (interim && options.onInterim) options.onInterim(interim);
    if (finalText.trim() && options.onFinal) options.onFinal(finalText.trim());
  };

  rec.onerror = (event) => {
    const map: Record<string, string> = {
      'not-allowed': 'Microphone permission denied. Allow mic access in browser settings.',
      'no-speech': 'No speech detected. Tap the mic and try again.',
      'audio-capture': 'No microphone detected on this device.',
      network: 'Speech recognition needs an internet connection in this browser.',
      aborted: '',
    };
    const msg = map[event.error] ?? `Voice input error: ${event.error}`;
    if (msg && options.onError) options.onError(msg);
  };

  rec.onend = () => {
    options.onEnd?.();
  };

  return rec;
}

export function listSpeechVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices();
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function speakText(
  text: string,
  options?: {
    rate?: number;
    pitch?: number;
    voiceName?: string;
    onStart?: () => void;
    onEnd?: () => void;
  }
): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return false;
  stopSpeaking();

  // Strip verbose markdown symbols so TTS sounds natural
  const cleaned = text
    .replace(/\[DEMO[^\]]*\]/gi, '')
    .replace(/\[MANUAL[^\]]*\]/gi, '')
    .replace(/[#*_`>~]/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, '. ')
    .trim();

  if (!cleaned) return false;

  const utterance = new SpeechSynthesisUtterance(cleaned.slice(0, 1200));
  utterance.rate = options?.rate ?? 1.0;
  utterance.pitch = options?.pitch ?? 1.0;

  if (options?.voiceName) {
    const match = window.speechSynthesis.getVoices().find((v) => v.name === options.voiceName);
    if (match) utterance.voice = match;
  } else {
    const preferred = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.startsWith('en-IN') || v.lang.startsWith('en-GB') || v.lang.startsWith('en-US'));
    if (preferred) utterance.voice = preferred;
  }

  utterance.onstart = () => options?.onStart?.();
  utterance.onend = () => options?.onEnd?.();
  utterance.onerror = () => options?.onEnd?.();

  window.speechSynthesis.speak(utterance);
  return true;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}
