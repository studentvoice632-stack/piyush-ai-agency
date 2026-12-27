import { getActiveProvider } from './aiProvider';
import { cleanTextForNaturalSpeech, getAgentVoiceProfile } from './voice';
import type { AgencySettings, AgentId } from '../types/agency';

// Official Google AI Studio Dec 2026 Free-Tier Human TTS models (v1beta required!)
const GEMINI_38_TTS_MODELS = [
  'gemini-3.8-flash-lite-tts', // Fastest, low-latency, natural Hindi/Hinglish real-time voice
  'gemini-3.8-flash-tts',      // Flagship studio-grade human voice
];
const LEGACY_TTS_MODEL = 'gemini-2.5-flash-preview-tts';

export interface GeminiTtsResult {
  played: boolean;
  model?: string;
  reason?: string;
}

// Short circuit-breaker & cache (only 20s on hard 429/503 — never locks out good TTS!)
let cachedEndpoint: { mode: 'interactions' | 'generateContent'; model: string } | null = null;
let cooldownUntil = 0;

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function hasRiffWavHeader(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength > 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46    // F
  );
}

function parsePcmSampleRate(mimeType: string): number {
  const m = mimeType.match(/rate\s*=\s*(\d+)/i);
  if (m) {
    const r = Number(m[1]);
    if (r >= 8000 && r <= 48000) return r;
  }
  return 24000;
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

async function playAudioBytes(bytes: Uint8Array, mimeType: string): Promise<boolean> {
  // CRITICAL: Never double-wrap RIFF WAV bytes! Gemini 3.8 unary returns complete WAV directly.
  const wavBlob = hasRiffWavHeader(bytes) || mimeType.toLowerCase().includes('wav')
    ? new Blob([bytes.buffer as ArrayBuffer], { type: 'audio/wav' })
    : wrapPcm16AsWav(bytes, parsePcmSampleRate(mimeType));

  stopGeminiAudio();
  const url = URL.createObjectURL(wavBlob);
  activeObjectUrl = url;
  const audio = new Audio(url);
  audio.playbackRate = 1.0; // Pure natural human speed — zero pitch/speed distortion!
  audio.preservesPitch = true;
  activeAudio = audio;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      stopGeminiAudio();
      resolve(ok);
    };
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    audio.play().catch(() => finish(false));
  });
}

async function callInteractionsTts(
  apiKey: string,
  model: string,
  text: string,
  voiceName: string,
  style: string,
  timeoutMs: number
): Promise<{ ok: true; bytes: Uint8Array; mime: string } | { ok: false; status: number }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        input: [
          {
            type: 'user_input',
            content: [
              {
                type: 'text',
                text,
                annotations: [
                  {
                    type: 'speech_metadata',
                    style,
                  },
                ],
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [{ voice: voiceName }],
        },
      }),
    });
    window.clearTimeout(timer);
    if (!res.ok) return { ok: false, status: res.status };

    const data = (await res.json()) as {
      output_audio?: { data?: string; mime_type?: string };
      steps?: {
        type?: string;
        content?: { type?: string; data?: string; mime_type?: string }[];
      }[];
    };

    if (data.output_audio?.data) {
      return {
        ok: true,
        bytes: base64ToUint8Array(data.output_audio.data),
        mime: data.output_audio.mime_type || 'audio/wav',
      };
    }

    const audioBlocks = (data.steps ?? [])
      .filter((s) => s.type === 'model_output')
      .flatMap((s) => s.content ?? [])
      .filter((c) => c.type === 'audio' && !!c.data);
    const last = audioBlocks[audioBlocks.length - 1];
    if (!last?.data) return { ok: false, status: 502 };

    return {
      ok: true,
      bytes: base64ToUint8Array(last.data),
      mime: last.mime_type || 'audio/wav',
    };
  } catch {
    window.clearTimeout(timer);
    return { ok: false, status: 0 };
  }
}

async function callGenerateContentTts(
  base: string,
  apiKey: string,
  model: string,
  text: string,
  voiceName: string,
  style: string,
  isGemini38: boolean,
  timeoutMs: number
): Promise<{ ok: true; bytes: Uint8Array; mime: string } | { ok: false; status: number }> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const part = isGemini38
      ? { text, speech_metadata: { style } }
      : { text };

    const res = await fetch(`${base}/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [part] }],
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
    if (!res.ok) return { ok: false, status: res.status };

    const data = (await res.json()) as {
      candidates?: {
        content?: {
          parts?: { inlineData?: { mimeType?: string; data?: string } }[];
        };
      }[];
    };
    const inline = data.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline?.data) return { ok: false, status: 502 };

    return {
      ok: true,
      bytes: base64ToUint8Array(inline.data),
      mime: inline.mimeType || (isGemini38 ? 'audio/wav' : 'audio/L16;rate=24000'),
    };
  } catch {
    window.clearTimeout(timer);
    return { ok: false, status: 0 };
  }
}

/**
 * Generates REAL studio-quality calm human speech via official Gemini 3.8 TTS
 * (`gemini-3.8-flash-lite-tts` -> `gemini-3.8-flash-tts` -> legacy `2.5-flash-preview-tts`).
 * Returns exact status & reason so the UI is ALWAYS 100% honest about which voice spoke.
 */
export async function speakWithGeminiTTS(
  agentId: AgentId,
  rawText: string,
  settings: AgencySettings
): Promise<GeminiTtsResult> {
  if (settings.operatingMode !== 'real_ai') {
    return { played: false, reason: 'Demo Mode active — Gemini key connect karein' };
  }
  const provider = getActiveProvider(settings);
  if (!provider || provider.id !== 'gemini' || !provider.apiKey.trim()) {
    return { played: false, reason: 'Gemini API key connect nahi hai' };
  }
  if (Date.now() < cooldownUntil) {
    return { played: false, reason: 'Gemini TTS busy (cooling down 20s)' };
  }

  const cleaned = cleanTextForNaturalSpeech(rawText).slice(0, 480);
  if (!cleaned) return { played: false, reason: 'Empty text' };

  const apiKey = provider.apiKey.trim();
  const base = provider.baseUrl.replace(/\/$/, '');
  const vp = getAgentVoiceProfile(agentId);

  // Build smart attempt queue putting cached working endpoint FIRST!
  const attempts: { mode: 'interactions' | 'generateContent'; model: string; is38: boolean; timeout: number }[] = [
    ...GEMINI_38_TTS_MODELS.map((model, i) => ({
      mode: 'interactions' as const,
      model,
      is38: true,
      timeout: i === 0 ? 11_000 : 14_000,
    })),
    ...GEMINI_38_TTS_MODELS.map((model) => ({
      mode: 'generateContent' as const,
      model,
      is38: true,
      timeout: 11_000,
    })),
    { mode: 'generateContent', model: LEGACY_TTS_MODEL, is38: false, timeout: 10_000 },
  ];

  if (cachedEndpoint) {
    const idx = attempts.findIndex(
      (a) => a.mode === cachedEndpoint!.mode && a.model === cachedEndpoint!.model
    );
    if (idx > 0) {
      const [hit] = attempts.splice(idx, 1);
      attempts.unshift(hit);
    }
  }

  let lastStatus = 0;
  for (const att of attempts.slice(0, 4)) {
    const out =
      att.mode === 'interactions'
        ? await callInteractionsTts(apiKey, att.model, cleaned, vp.geminiVoice, vp.voiceStyle, att.timeout)
        : await callGenerateContentTts(base, apiKey, att.model, cleaned, vp.geminiVoice, vp.voiceStyle, att.is38, att.timeout);

    if (out.ok) {
      cachedEndpoint = { mode: att.mode, model: att.model };
      const played = await playAudioBytes(out.bytes, out.mime);
      if (played) {
        return { played: true, model: att.model };
      }
      return { played: false, reason: 'Browser autoplay blocked — screen tap karein' };
    }

    lastStatus = out.status;
    if (out.status === 401 || out.status === 403) {
      return { played: false, reason: 'Gemini API key unauthorized' };
    }
    if (out.status === 429) {
      cooldownUntil = Date.now() + 25_000;
      return { played: false, reason: 'Gemini TTS quota limit (429) — 25s baad retry' };
    }
  }

  if (lastStatus === 503) {
    cooldownUntil = Date.now() + 20_000;
    return { played: false, reason: 'Gemini TTS high demand (503)' };
  }
  return { played: false, reason: lastStatus ? `Gemini TTS HTTP ${lastStatus}` : 'Gemini TTS timeout / network' };
}
