import type { AgentId } from '../types/agency';

export interface VoiceCapabilities {
  speechRecognition: boolean;
  speechSynthesis: boolean;
  mediaRecorder: boolean;
  preferredAudioMime: string;
}

export interface AgentVoiceProfile {
  gender: 'male' | 'female';
  geminiVoice: string;
  voiceStyle: string; // Sent in Gemini 3.8 speech_metadata.style for calm human delivery
  label: string;
  shortLabel: string;
  pitch: number; // Strictly 1.0 on device fallback so Android never sounds metallic/robotic
  rate: number;  // Calm, relaxed normal human speaking speed (0.88 - 0.94)
  voiceSlot: number;
}

/**
 * Distinct Male & Female human voice identities for all 13 team members.
 * Every voiceStyle enforces a relaxed, natural, calm normal human speaking pace.
 */
export const AGENT_VOICE_PROFILES: Record<AgentId, AgentVoiceProfile> = {
  manager: {
    gender: 'male',
    geminiVoice: 'Charon',
    voiceStyle: 'warm, calm, reassuring senior Indian male colleague speaking softly and clearly on a phone call at a relaxed, unhurried natural human pace',
    label: '♂ Male · Calm Boss',
    shortLabel: '♂ Male · Calm',
    pitch: 1.0,
    rate: 0.91,
    voiceSlot: 0,
  },
  researcher: {
    gender: 'female',
    geminiVoice: 'Kore',
    voiceStyle: 'friendly, clear, natural Indian female analyst speaking comfortably and calmly like a real teammate explaining something at a relaxed normal human pace',
    label: '♀ Female · Clear Analyst',
    shortLabel: '♀ Female · Clear',
    pitch: 1.0,
    rate: 0.92,
    voiceSlot: 0,
  },
  strategist: {
    gender: 'female',
    geminiVoice: 'Aoede',
    voiceStyle: 'warm, expressive, genuine Indian female creative writer speaking casually and calmly like a friend on a voice call at a relaxed natural pace',
    label: '♀ Female · Warm Creative',
    shortLabel: '♀ Female · Warm',
    pitch: 1.0,
    rate: 0.92,
    voiceSlot: 1,
  },
  inspector: {
    gender: 'male',
    geminiVoice: 'Orus',
    voiceStyle: 'steady, thoughtful, polite Indian male quality reviewer speaking calmly and clearly at a normal relaxed conversational pace',
    label: '♂ Male · Steady QA',
    shortLabel: '♂ Male · Steady',
    pitch: 1.0,
    rate: 0.9,
    voiceSlot: 1,
  },
  planner: {
    gender: 'male',
    geminiVoice: 'Puck',
    voiceStyle: 'approachable, relaxed Indian male video planner speaking naturally and calmly at a comfortable everyday human pace without rushing',
    label: '♂ Male · Relaxed Planner',
    shortLabel: '♂ Male · Relaxed',
    pitch: 1.0,
    rate: 0.93,
    voiceSlot: 2,
  },
  creator1: {
    gender: 'female',
    geminiVoice: 'Leda',
    voiceStyle: 'soft, thoughtful, natural Indian female creative director speaking gently and warmly at a slow relaxed conversational pace',
    label: '♀ Female · Soft Director',
    shortLabel: '♀ Female · Soft',
    pitch: 1.0,
    rate: 0.91,
    voiceSlot: 2,
  },
  creator2: {
    gender: 'male',
    geminiVoice: 'Fenrir',
    voiceStyle: 'grounded, calm, natural Indian male producer speaking comfortably and slowly like a real coworker on a phone call',
    label: '♂ Male · Deep Producer',
    shortLabel: '♂ Male · Deep',
    pitch: 1.0,
    rate: 0.9,
    voiceSlot: 3,
  },
  voice: {
    gender: 'female',
    geminiVoice: 'Zephyr',
    voiceStyle: 'very gentle, soothing, warm Indian female voice coach speaking slowly, softly, and clearly like a real human mentor',
    label: '♀ Female · Gentle Coach',
    shortLabel: '♀ Female · Gentle',
    pitch: 1.0,
    rate: 0.89,
    voiceSlot: 3,
  },
  editor: {
    gender: 'male',
    geminiVoice: 'Puck',
    voiceStyle: 'friendly, natural Indian male video editor speaking clearly and comfortably at an unhurried normal conversational speed',
    label: '♂ Male · Friendly Editor',
    shortLabel: '♂ Male · Friendly',
    pitch: 1.0,
    rate: 0.93,
    voiceSlot: 4,
  },
  auditor: {
    gender: 'female',
    geminiVoice: 'Kore',
    voiceStyle: 'calm, composed, honest Indian female auditor speaking softly and clearly at a steady unhurried pace',
    label: '♀ Female · Composed Auditor',
    shortLabel: '♀ Female · Calm',
    pitch: 1.0,
    rate: 0.9,
    voiceSlot: 4,
  },
  thumbnail: {
    gender: 'female',
    geminiVoice: 'Leda',
    voiceStyle: 'pleasant, friendly Indian female graphic designer speaking warmly and naturally at a relaxed normal human speed',
    label: '♀ Female · Friendly Design',
    shortLabel: '♀ Female · Pleasant',
    pitch: 1.0,
    rate: 0.92,
    voiceSlot: 5,
  },
  publisher: {
    gender: 'male',
    geminiVoice: 'Orus',
    voiceStyle: 'smooth, calm, polite Indian male social media manager speaking warmly and unhurriedly like a real colleague',
    label: '♂ Male · Smooth Host',
    shortLabel: '♂ Male · Smooth',
    pitch: 1.0,
    rate: 0.91,
    voiceSlot: 5,
  },
  growth: {
    gender: 'female',
    geminiVoice: 'Aoede',
    voiceStyle: 'encouraging, calm, natural Indian female advisor speaking clearly and warmly at a comfortable human pace',
    label: '♀ Female · Smart Advisor',
    shortLabel: '♀ Female · Warm',
    pitch: 1.0,
    rate: 0.92,
    voiceSlot: 6,
  },
};

export function getAgentVoiceProfile(agentId: AgentId): AgentVoiceProfile {
  return AGENT_VOICE_PROFILES[agentId] ?? AGENT_VOICE_PROFILES.manager;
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
      'not-allowed': 'Microphone permission denied. Browser settings mein mic Allow kijiye.',
      'no-speech': 'Awaaz sunai nahi di — mic daba ke thoda clear boliye.',
      'audio-capture': 'Is device mein microphone detect nahi hua.',
      network: 'Voice-to-text ke liye internet connection chahiye.',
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

// Chrome loads voices asynchronously on Android — warm them up early
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices();
    window.speechSynthesis.onvoiceschanged = () => {
      window.speechSynthesis.getVoices();
    };
  } catch {
    // ignore
  }
}

const FEMALE_NAME_RE =
  /female|woman|girl|lekha|veena|neerja|aditi|kajal|heera|kalpana|kavya|priya|swara|ananya|aria|jenny|samantha|zira|hazel|susan|linda|victoria|karen|moira|tessa|serena|sara|emma|olivia|ava|sonia|libby|natasha|fiona|hira|hi-in-x-hie|hi-in-x-hia|en-in-x-ena|en-in-x-enc/i;

const MALE_NAME_RE =
  /\bmale\b|\bman\b|rishi|prabhat|ravi|arjun|madhur|rahul|hemant|daniel|alex|david|mark|george|oliver|ryan|guy|james|tom|fred|aaron|nathan|hi-in-x-hib|hi-in-x-hid|en-in-x-enb|en-in-x-end|en-in-x-ene/i;

function guessVoiceGender(v: SpeechSynthesisVoice): 'male' | 'female' | 'unknown' {
  const n = v.name.toLowerCase();
  if (FEMALE_NAME_RE.test(n)) return 'female';
  if (MALE_NAME_RE.test(n)) return 'male';
  if (n.includes('google uk english male')) return 'male';
  if (n.includes('google uk english female')) return 'female';
  if (n.includes('google us english')) return 'female';
  if (n.includes('google हिन्दी') || n.includes('google hindi')) return 'female';
  return 'unknown';
}

function scoreVoice(v: SpeechSynthesisVoice): number {
  let s = 0;
  const name = v.name.toLowerCase();
  const lang = v.lang.toLowerCase();

  if (lang.startsWith('hi-in') || lang === 'hi') s += 46;
  else if (lang.startsWith('en-in')) s += 44;
  else if (lang.startsWith('en-gb')) s += 26;
  else if (lang.startsWith('en-us')) s += 24;
  else if (lang.startsWith('en')) s += 16;

  if (/natural|neural|online|wavenet|studio|premium|enhanced/i.test(name)) s += 38;
  if (/google/i.test(name)) s += 28;
  if (/samantha|rishi|veena|lekha|neerja|prabhat|aditi|kajal|aria|guy|jenny|swara|madhur/i.test(name)) s += 24;
  if (/espeak|flite|compact/i.test(name)) s -= 45;

  return s;
}

export function getBestNaturalVoices(limit = 16): SpeechSynthesisVoice[] {
  const all = listSpeechVoices();
  return [...all]
    .sort((a, b) => scoreVoice(b) - scoreVoice(a))
    .slice(0, limit);
}

export function pickVoiceForAgentProfile(
  profile: AgentVoiceProfile,
  overrideVoiceName?: string
): SpeechSynthesisVoice | null {
  const all = listSpeechVoices();
  if (all.length === 0) return null;

  if (overrideVoiceName) {
    const exact = all.find((v) => v.name === overrideVoiceName);
    if (exact) return exact;
  }

  const good = [...all]
    .filter((v) => scoreVoice(v) >= 10)
    .sort((a, b) => scoreVoice(b) - scoreVoice(a));

  const pool = good.length > 0 ? good : all;
  const genderMatches = pool.filter((v) => guessVoiceGender(v) === profile.gender);
  if (genderMatches.length > 0) {
    return genderMatches[profile.voiceSlot % genderMatches.length];
  }

  const unknowns = pool.filter((v) => guessVoiceGender(v) === 'unknown');
  if (unknowns.length > 0) {
    return unknowns[profile.voiceSlot % unknowns.length];
  }

  return pool[profile.voiceSlot % pool.length];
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
  return ranked[agentIndex % ranked.length];
}

export function cleanTextForNaturalSpeech(text: string): string {
  if (/\{\s*"error"\s*:|HTTP\s*(4\d\d|5\d\d)|UNAVAILABLE/i.test(text)) {
    const m = text.match(/HTTP\s*(503|429|404|401|403)/i);
    if (m?.[1] === '503') {
      return 'Boss, Gemini server abhi thoda busy hai. Kuch second baad phir try kijiye.';
    }
    if (m?.[1] === '429') {
      return 'Boss, Gemini ki free limit abhi full ho gayi hai. Thodi der baad try kijiye.';
    }
    return 'Boss, AI server se abhi connection nahi ban paya. Kripya internet ya API key check karein.';
  }

  return text
    .replace(/\[DEMO[^\]]*\]/gi, '')
    .replace(/\[MANUAL[^\]]*\]/gi, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/\{[^{}]{40,}\}/g, '')
    .replace(/✅|🟡|🔴|🟠|⏳|🎙|⚠️|•|⚡|🔍|✍️|🛡|♂|♀|🎬|🚀|🔥|💡/g, '')
    .replace(/https?:\/\/\S+/g, 'link')
    .replace(/[#*_`>~]/g, '')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n/g, '. ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function speakAsAgentDeviceVoice(
  agentId: AgentId,
  rawText: string,
  options?: {
    rateOverride?: number;
    overrideVoiceName?: string;
    onStart?: () => void;
    onEnd?: () => void;
  }
): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      options?.onEnd?.();
      resolve(false);
      return;
    }

    stopSpeaking();
    const cleaned = cleanTextForNaturalSpeech(rawText);
    if (!cleaned) {
      options?.onEnd?.();
      resolve(false);
      return;
    }

    const profile = getAgentVoiceProfile(agentId);
    const utterance = new SpeechSynthesisUtterance(cleaned.slice(0, 700));
    const chosen = pickVoiceForAgentProfile(profile, options?.overrideVoiceName);
    if (chosen) utterance.voice = chosen;

    // STRICT natural pitch (1.0) & calm relaxed human speaking speed (~0.88 - 0.94)
    const userRate = options?.rateOverride ? Math.max(0.85, Math.min(1.0, options.rateOverride)) : 1.0;
    utterance.rate = Math.max(0.84, Math.min(0.95, profile.rate * userRate));
    utterance.pitch = 1.0;

    let finished = false;
    const done = (ok: boolean) => {
      if (finished) return;
      finished = true;
      options?.onEnd?.();
      resolve(ok);
    };

    utterance.onstart = () => options?.onStart?.();
    utterance.onend = () => done(true);
    utterance.onerror = () => done(false);

    const maxMs = Math.min(28000, Math.max(4500, cleaned.length * 110));
    window.setTimeout(() => done(true), maxMs);

    try {
      window.speechSynthesis.speak(utterance);
    } catch {
      done(false);
    }
  });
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
  utterance.rate = Math.max(0.84, Math.min(0.95, options?.rate ?? 0.91));
  utterance.pitch = 1.0;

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
