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

/**
 * Scores installed voices so neural/Google/Microsoft Natural Hindi & Indian English
 * voices are always preferred over flat robotic default voices.
 */
function scoreVoice(v: SpeechSynthesisVoice): number {
  let s = 0;
  const name = v.name.toLowerCase();
  const lang = v.lang.toLowerCase();

  if (lang.startsWith('hi-in') || lang === 'hi') s += 45;
  else if (lang.startsWith('en-in')) s += 42;
  else if (lang.startsWith('en-gb')) s += 26;
  else if (lang.startsWith('en-us')) s += 22;
  else if (lang.startsWith('en')) s += 15;

  if (/natural|neural|online|wavenet|studio|premium|enhanced/i.test(name)) s += 40;
  if (/google/i.test(name)) s += 28;
  if (/samantha|rishi|veena|lekha|neerja|prabhat|aditi|kajal|aria|guy|jenny/i.test(name)) s += 22;
  if (/espeak|flite|compact/i.test(name)) s -= 40;

  return s;
}

export function getBestNaturalVoices(limit = 12): SpeechSynthesisVoice[] {
  const all = listSpeechVoices();
  return [...all]
    .sort((a, b) => scoreVoice(b) - scoreVoice(a))
    .slice(0, limit);
}

export function pickVoiceForAgent(preferredVoiceName?: string, agentIndex = 0): SpeechSynthesisVoice | null {
  const all = listSpeechVoices();
  if (all.length === 0) return null;
  if (preferredVoiceName) {
    const exact = all.find((v) => v.name === preferredVoiceName);
    if (exact) return exact;
  }
  const ranked = [...all]
    .filter((v) => scoreVoice(v) > 0)
    .sort((a, b) => scoreVoice(b) - scoreVoice(a));
  if (ranked.length === 0) return all[0];
  return ranked[agentIndex % Math.min(ranked.length, 4)];
}

export function cleanTextForNaturalSpeech(text: string): string {
  return text
    .replace(/\[DEMO[^\]]*\]/gi, '')
    .replace(/\[MANUAL[^\]]*\]/gi, '')
    .replace(/✅|🟡|🔴|🟠|⏳|🎙|⚠️|•|⚡|🔍|✍️|🛡/g, '')
    .replace(/https?:\/\/\S+/g, 'link')
    .replace(/[#*_`>~]/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();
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

  const cleaned = cleanTextForNaturalSpeech(text);
  if (!cleaned) return false;

  const utterance = new SpeechSynthesisUtterance(cleaned.slice(0, 1200));
  utterance.rate = Math.max(0.8, Math.min(1.3, options?.rate ?? 1.0));
  utterance.pitch = Math.max(0.88, Math.min(1.14, options?.pitch ?? 1.0));

  const chosen = pickVoiceForAgent(options?.voiceName, 0);
  if (chosen) utterance.voice = chosen;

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
