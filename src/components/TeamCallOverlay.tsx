import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Cpu,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import {
  cleanTextForNaturalSpeech,
  createSpeechRecognizer,
  getVoiceCapabilities,
  pickVoiceForAgent,
  stopSpeaking,
  type SpeechRecognitionInstance,
} from '../services/voice';
import { speakWithGeminiTTS, stopGeminiAudio } from '../services/geminiTts';
import { getActiveProvider } from '../services/aiProvider';
import type { AgencySettings, AgentConfig, AgentId } from '../types/agency';

interface TeamCallOverlayProps {
  projectId: string | null;
  selectedAgentIds: AgentId[];
  onClose: () => void;
  onOpenRealAISetup: () => void;
}

async function speakAsAgent(
  agent: AgentConfig,
  rawText: string,
  settings: AgencySettings,
  muted: boolean
): Promise<'gemini' | 'device' | 'muted'> {
  if (muted) return 'muted';

  // 1) Try Studio-Grade Gemini Native Neural TTS when Gemini Real AI is active
  const playedGemini = await speakWithGeminiTTS(agent.id, rawText, settings);
  if (playedGemini) return 'gemini';

  // 2) Clean un-distorted device speech fallback (pitch strictly 1.0)
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve('device');
      return;
    }

    stopSpeaking();
    const cleaned = cleanTextForNaturalSpeech(rawText);
    if (!cleaned) {
      resolve('device');
      return;
    }

    const utterance = new SpeechSynthesisUtterance(cleaned.slice(0, 750));
    utterance.pitch = 1.0; // Never distort pitch — keeps human tone natural!
    utterance.rate = Math.max(0.92, Math.min(1.08, settings.voiceRate || 0.98));

    const chosen = pickVoiceForAgent(settings.voiceName, 0);
    if (chosen) utterance.voice = chosen;

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      resolve('device');
    };

    utterance.onend = done;
    utterance.onerror = done;
    window.setTimeout(done, Math.min(26000, Math.max(4000, cleaned.length * 90)));

    window.speechSynthesis.speak(utterance);
  });
}

export const TeamCallOverlay: React.FC<TeamCallOverlayProps> = ({
  projectId,
  selectedAgentIds,
  onClose,
  onOpenRealAISetup,
}) => {
  const { agents, settings, sendWarRoomMessage } = useAgency();
  const caps = getVoiceCapabilities();
  const activeProvider = getActiveProvider(settings);
  const isRealAI = settings.operatingMode === 'real_ai' && !!activeProvider;
  const isGeminiTTS = isRealAI && activeProvider?.id === 'gemini';

  const [callState, setCallState] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>('idle');
  const [activeSpeakerId, setActiveSpeakerId] = useState<AgentId | null>('manager');
  const [speakerLine, setSpeakerLine] = useState(
    isRealAI
      ? 'Team Call LIVE! Har agent ka naam rectangle card mein hai. Mic dabao ya neeche likho.'
      : 'Team Call Ready (Demo Mode). Upar se free Gemini key lagate hi studio natural voice aur real AI brain chalu ho jayega.'
  );
  const [voiceEngineUsed, setVoiceEngineUsed] = useState<'gemini' | 'device' | null>(null);
  const [userHeard, setUserHeard] = useState('');
  const [typedCmd, setTypedCmd] = useState('');
  const [muted, setMuted] = useState(false);
  const [autoListen, setAutoListen] = useState(caps.speechRecognition);
  const [error, setError] = useState('');
  const [turnProgress, setTurnProgress] = useState<{ index: number; total: number } | null>(null);

  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const endedRef = useRef(false);
  const mutedRef = useRef(muted);
  const autoListenRef = useRef(autoListen);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    autoListenRef.current = autoListen;
  }, [autoListen]);

  const stopAll = useCallback(() => {
    endedRef.current = true;
    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }
    recRef.current = null;
    stopSpeaking();
    stopGeminiAudio();
    setCallState('idle');
    setTurnProgress(null);
  }, []);

  useEffect(() => {
    endedRef.current = false;
    return () => stopAll();
  }, [stopAll]);

  const startListeningRef = useRef<() => void>(() => undefined);

  const runTurn = useCallback(
    async (utterance: string, fromVoice: boolean) => {
      const cleaned = utterance.trim();
      if (!cleaned || endedRef.current) return;

      setError('');
      setUserHeard(cleaned);
      setCallState('thinking');
      setTurnProgress(null);

      const replies = await sendWarRoomMessage({
        text: cleaned,
        targetAgentIds: selectedAgentIds.length > 0 ? selectedAgentIds : ['manager', 'researcher', 'strategist', 'editor'],
        projectId,
        isVoiceTranscript: fromVoice,
        onProgress: (agentId, index, total) => {
          if (endedRef.current) return;
          setActiveSpeakerId(agentId);
          setTurnProgress({ index, total });
          const ag = agents.find((a) => a.id === agentId);
          setSpeakerLine(`${ag?.name ?? agentId} soch rahe hain...`);
        },
        shouldStop: () => endedRef.current,
      });

      if (endedRef.current) return;

      for (let i = 0; i < replies.length; i++) {
        if (endedRef.current) break;
        const msg = replies[i];
        const ag = msg.agentId ? agents.find((a) => a.id === msg.agentId) : null;
        if (!ag) continue;

        setActiveSpeakerId(ag.id);
        setTurnProgress({ index: i + 1, total: replies.length });
        setSpeakerLine(msg.text);
        setCallState('speaking');

        const engine = await speakAsAgent(ag, msg.text, settings, mutedRef.current);
        if (engine !== 'muted') setVoiceEngineUsed(engine);
      }

      setTurnProgress(null);
      if (endedRef.current) return;

      if (autoListenRef.current && caps.speechRecognition) {
        setCallState('listening');
        window.setTimeout(() => {
          if (!endedRef.current && autoListenRef.current) {
            startListeningRef.current();
          }
        }, 350);
      } else {
        setCallState('idle');
      }
    },
    [agents, caps.speechRecognition, projectId, selectedAgentIds, sendWarRoomMessage, settings]
  );

  const startListening = useCallback(() => {
    setError('');
    if (!caps.speechRecognition) {
      setError('Hands-free mic browser support nahi hai — neeche box mein likhkar bhejo, team bolkar reply degi!');
      setCallState('idle');
      return;
    }

    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }
    stopSpeaking();
    stopGeminiAudio();

    const rec = createSpeechRecognizer({
      lang: 'en-IN',
      continuous: false,
      interimResults: true,
      onInterim: (txt) => setUserHeard(txt),
      onFinal: (finalText) => {
        recRef.current = null;
        runTurn(finalText, true);
      },
      onError: (msg) => {
        recRef.current = null;
        if (!endedRef.current) {
          setError(msg);
          setCallState('idle');
        }
      },
      onEnd: () => {
        recRef.current = null;
      },
    });

    if (!rec) {
      setError('Speech recognizer start nahi ho paya.');
      setCallState('idle');
      return;
    }

    recRef.current = rec;
    try {
      rec.start();
      setCallState('listening');
    } catch {
      setError('Microphone permission allow kijiye ya neeche likhkar command dijiye.');
      setCallState('idle');
    }
  }, [caps.speechRecognition, runTurn]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  // Welcome greeting from AI Manager when Boss joins call
  useEffect(() => {
    let cancelled = false;
    const greet = async () => {
      const mgr = agents.find((a) => a.id === 'manager');
      if (!mgr || cancelled || endedRef.current) return;
      setActiveSpeakerId('manager');
      setCallState('speaking');
      const greeting = isRealAI
        ? 'Namaste Boss Piyush. Poori team call par ready hai. Bataiye aaj kis Reel par kaam shuru karna hai?'
        : 'Namaste Boss Piyush. Team call ready hai. Real AI aur natural studio voice ke liye upar button se free Gemini key connect karein.';
      setSpeakerLine(greeting);
      const engine = await speakAsAgent(mgr, greeting, settings, mutedRef.current);
      if (engine !== 'muted') setVoiceEngineUsed(engine);
      if (!cancelled && !endedRef.current) {
        if (caps.speechRecognition && autoListenRef.current) {
          startListening();
        } else {
          setCallState('idle');
        }
      }
    };
    greet();
    return () => {
      cancelled = true;
    };
    // Run once on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleMic = () => {
    if (callState === 'listening') {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setCallState('idle');
      return;
    }
    stopSpeaking();
    stopGeminiAudio();
    startListening();
  };

  const handleTypedSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const t = typedCmd.trim();
    if (!t) return;
    setTypedCmd('');
    runTurn(t, false);
  };

  const activeAgent = agents.find((a) => a.id === activeSpeakerId) ?? agents[0];
  const participants = agents.filter((a) => selectedAgentIds.includes(a.id));

  return (
    <div
      className="voice-overlay"
      role="dialog"
      aria-label="Team Conference Call"
      style={{ padding: 'calc(14px + var(--safe-top)) 14px calc(18px + var(--safe-bottom))', gap: 10 }}
    >
      {/* Top Call Bar */}
      <div className="row-between" style={{ width: '100%', maxWidth: 640, flexWrap: 'wrap', gap: 6 }}>
        <div className="row-wrap" style={{ gap: 6 }}>
          <span className="badge badge-danger">● LIVE CALL · {participants.length}</span>
          {isGeminiTTS ? (
            <span className="badge badge-success">
              <Cpu size={11} /> {voiceEngineUsed === 'gemini' ? 'Studio Neural Voice' : 'Gemini AI Ready'}
            </span>
          ) : (
            <button
              type="button"
              className="badge badge-warning"
              style={{ cursor: 'pointer' }}
              onClick={() => {
                stopAll();
                onOpenRealAISetup();
              }}
            >
              Tap: Connect Free Gemini AI + Human Voice
            </button>
          )}
        </div>
        <button
          type="button"
          className="btn btn-sm btn-danger"
          style={{ minHeight: 32, padding: '0 12px' }}
          onClick={() => {
            stopAll();
            onClose();
          }}
        >
          <PhoneOff size={14} /> Leave
        </button>
      </div>

      {/* Proper Rectangular Zoom / Meet-Style Team Grid */}
      <div
        style={{
          width: '100%',
          maxWidth: 640,
          flex: 1,
          minHeight: 160,
          overflowY: 'auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 8,
          alignContent: 'start',
          paddingRight: 2,
        }}
      >
        {participants.map((ag) => {
          const isTalking = activeSpeakerId === ag.id && callState === 'speaking';
          const isThinking = activeSpeakerId === ag.id && callState === 'thinking';
          return (
            <div
              key={ag.id}
              style={{
                background: isTalking ? 'rgba(34,197,94,0.14)' : isThinking ? 'rgba(230,169,60,0.12)' : '#12151e',
                border: `1.5px solid ${isTalking ? '#22c55e' : isThinking ? '#e6a93c' : 'rgba(255,255,255,0.1)'}`,
                borderRadius: 12,
                padding: '10px 12px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 6,
                minHeight: 74,
                transition: 'all 180ms ease',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 700, fontSize: '0.88rem', color: isTalking ? '#86efac' : '#f5f5f4', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {ag.name}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {ag.role}
                </div>
              </div>
              <div
                style={{
                  fontSize: '0.67rem',
                  fontWeight: 700,
                  color: isTalking ? '#4ade80' : isThinking ? '#fbbf24' : 'var(--text-muted)',
                }}
              >
                {isTalking
                  ? '● BOL RAHE HAIN...'
                  : isThinking
                    ? '● Soch rahe hain...'
                    : '○ Sun rahe hain'}
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Spoken Transcript Box */}
      <div
        className="card-compact stack gap-2"
        style={{ width: '100%', maxWidth: 640, background: '#12151e', border: '1px solid var(--border-default)' }}
      >
        <div className="row-between" style={{ fontSize: '0.72rem' }}>
          <strong style={{ color: 'var(--accent)' }}>
            {activeAgent.name} ({activeAgent.role}) {turnProgress ? `· ${turnProgress.index}/${turnProgress.total}` : ''}
          </strong>
          <span style={{ color: callState === 'listening' ? 'var(--accent)' : callState === 'speaking' ? 'var(--success)' : 'var(--text-muted)' }}>
            {callState === 'listening' ? 'Listening...' : callState === 'thinking' ? 'Thinking...' : callState === 'speaking' ? 'Speaking...' : 'Ready'}
          </span>
        </div>
        {userHeard && (
          <div style={{ fontSize: '0.74rem', color: '#fde68a' }}>
            Boss Piyush: “{userHeard}”
          </div>
        )}
        <div style={{ fontSize: '0.82rem', color: 'var(--text-primary)', lineHeight: 1.45, maxHeight: 74, overflowY: 'auto' }}>
          {speakerLine}
        </div>
        {error && (
          <div className="row gap-2" style={{ color: '#fca5a5', fontSize: '0.74rem' }}>
            <AlertCircle size={14} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="stack gap-2" style={{ width: '100%', maxWidth: 640 }}>
        <form onSubmit={handleTypedSubmit} className="row gap-2">
          <input
            className="input"
            style={{ minHeight: 42, fontSize: '0.84rem' }}
            placeholder="Command likho: Sab report do / Research karo..."
            value={typedCmd}
            onChange={(e) => setTypedCmd(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm" style={{ minHeight: 42 }} disabled={!typedCmd.trim() || callState === 'thinking'}>
            <Send size={16} />
          </button>
        </form>

        <div className="row-between">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              if (next) {
                stopSpeaking();
                stopGeminiAudio();
              }
            }}
          >
            {muted ? <VolumeX size={16} color="var(--danger)" /> : <Volume2 size={16} />}
            {muted ? 'Unmute' : 'Mute'}
          </button>

          <button
            type="button"
            className="btn btn-primary"
            style={{
              minHeight: 48,
              borderRadius: 99,
              padding: '0 24px',
              background: callState === 'listening' ? 'var(--danger)' : 'var(--accent)',
              color: callState === 'listening' ? '#fff' : '#0b0c0f',
            }}
            onClick={handleToggleMic}
            disabled={callState === 'thinking'}
          >
            {callState === 'listening' ? <MicOff size={18} /> : <Mic size={18} />}
            {callState === 'listening' ? 'Stop Mic' : 'Bolo (Speak)'}
          </button>

          <label className="row gap-2" style={{ fontSize: '0.72rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={autoListen}
              disabled={!caps.speechRecognition}
              onChange={(e) => setAutoListen(e.target.checked)}
            />
            Auto-listen
          </label>
        </div>
      </div>
    </div>
  );
};
