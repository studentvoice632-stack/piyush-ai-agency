import { getActiveProvider } from './aiProvider';
import { cleanTextForNaturalSpeech, getAgentVoiceProfile } from './voice';
import type { AgencySettings, AgentId } from '../types/agency';

const TTS_MODEL_CANDIDATES = [
  'gemini-2.5-flash-preview-tts',
  'gemini-3.8-flash-tts',
];

// Fast circuit-breaker + model cache so slow/busy TTS never stalls the team call
let cachedWorkingTtsModel: string | null = null;
let ttsCooldownUntil = 0;

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function wrapPcm16AsWav(pcmBytes: Uint8Array, sampleRate = 24000): Blob {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = pcmBytes.byteLength;
  const header = new ArrayBuffer(44);
  const view = new DataView(header);

  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  return new Blob([header, pcmBytes.buffer as ArrayBuffer], { type: 'audio/wav' });
}

let activeAudio: HTMLAudioElement | null = null;
let activeObjectUrl: string | null = null;

export function stopGeminiAudio(): void {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (activeObjectUrl) {
    URL.revokeObjectURL(activeObjectUrl);
    activeObjectUrl = null;
  }
}

export function isGeminiTtsCoolingDown(): boolean {
  return Date.now() < ttsCooldownUntil;
}

/**
 * Fast studio-quality Gemini Native TTS with distinct Male/Female prebuilt voices.
 * Uses a strict 4.2s timeout + 90s circuit breaker on failure so replies stay instant!
 */
export async function speakWithGeminiTTS(
  agentId: AgentId,
  rawText: string,
  settings: AgencySettings
): Promise<boolean> {
  if (settings.operatingMode !== 'real_ai') return false;
  if (Date.now() < ttsCooldownUntil) return false;

  const provider = getActiveProvider(settings);
  if (!provider || provider.id !== 'gemini' || !provider.apiKey.trim()) return false;

  const cleaned = cleanTextForNaturalSpeech(rawText).slice(0, 460);
  if (!cleaned) return false;

  const base = provider.baseUrl.replace(/\/$/, '');
  const key = encodeURIComponent(provider.apiKey.trim());
  const voiceName = getAgentVoiceProfile(agentId).geminiVoice;

  const order = cachedWorkingTtsModel
    ? [cachedWorkingTtsModel, ...TTS_MODEL_CANDIDATES.filter((m) => m !== cachedWorkingTtsModel)]
    : TTS_MODEL_CANDIDATES;

  for (const model of order) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 4200);
    try {
      const res = await fetch(`${base}/models/${model}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: cleaned }] }],
          generationConfig: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        }),
      });
      window.clearTimeout(timer);

      if (!res.ok) {
        // Rate limit or temporary spike — stop stalling immediately
        if (res.status === 429 || res.status === 503) {
          ttsCooldownUntil = Date.now() + 90_000;
          return false;
        }
        continue;
      }

      const data = (await res.json()) as {
        candidates?: {
          content?: {
            parts?: { inlineData?: { mimeType?: string; data?: string } }[];
          };
        }[];
      };
      const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inline?.data) continue;

      cachedWorkingTtsModel = model;
      const bytes = base64ToUint8Array(inline.data);
      const mime = (inline.mimeType || '').toLowerCase();
      const wavBlob = mime.includes('wav')
        ? new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' })
        : wrapPcm16AsWav(bytes, 24000);

      stopGeminiAudio();
      const url = URL.createObjectURL(wavBlob);
      activeObjectUrl = url;
      const audio = new Audio(url);
      activeAudio = audio;

      await new Promise<void>((resolve) => {
        audio.onended = () => {
          stopGeminiAudio();
          resolve();
        };
        audio.onerror = () => {
          stopGeminiAudio();
          resolve();
        };
        audio.play().catch(() => {
          stopGeminiAudio();
          resolve();
        });
      });
      return true;
    } catch {
      window.clearTimeout(timer);
      // Timeout or network hiccup — trip short cooldown so next turn is instant
      ttsCooldownUntil = Date.now() + 60_000;
      return false;
    }
  }

  ttsCooldownUntil = Date.now() + 90_000;
  return false;
}
