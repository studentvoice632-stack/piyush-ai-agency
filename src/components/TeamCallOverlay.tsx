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
import { AgentIcon } from './Icons';
import {
  createSpeechRecognizer,
  getVoiceCapabilities,
  listSpeechVoices,
  stopSpeaking,
  type SpeechRecognitionInstance,
} from '../services/voice';
import { getActiveProvider } from '../services/aiProvider';
import type { AgentConfig, AgentId } from '../types/agency';

interface TeamCallOverlayProps {
  projectId: string | null;
  selectedAgentIds: AgentId[];
  onClose: () => void;
  onOpenRealAISetup: () => void;
}

// Distinct voice pitch/rate profiles so every agent sounds noticeably different on the conference call
const AGENT_VOICE_PROFILE: Record<AgentId, { pitch: number; rate: number }> = {
  manager: { pitch: 0.86, rate: 0.98 },
  researcher: { pitch: 1.0, rate: 1.05 },
  strategist: { pitch: 1.12, rate: 1.08 },
  inspector: { pitch: 0.92, rate: 1.0 },
  planner: { pitch: 0.98, rate: 1.02 },
  creator1: { pitch: 1.15, rate: 1.04 },
  creator2: { pitch: 1.04, rate: 1.02 },
  voice: { pitch: 1.22, rate: 1.0 },
  editor: { pitch: 0.9, rate: 1.08 },
  auditor: { pitch: 0.82, rate: 0.95 },
  thumbnail: { pitch: 1.18, rate: 1.06 },
  publisher: { pitch: 1.08, rate: 1.04 },
  growth: { pitch: 0.95, rate: 1.06 },
};

function speakAsAgent(
  agent: AgentConfig,
  rawText: string,
  baseRate: number,
  muted: boolean
): Promise<void> {
  return new Promise((resolve) => {
    if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      resolve();
      return;
    }

    stopSpeaking();

    const cleaned = rawText
      .replace(/\[DEMO[^\]]*\]/gi, '')
      .replace(/\[MANUAL[^\]]*\]/gi, '')
      .replace(/✅|🟡|🔴|🟠|⏳|🎙|⚠️|•/g, '')
      .replace(/[#*_`>~]/g, '')
      .replace(/https?:\/\/\S+/g, 'link')
      .replace(/\n+/g, '. ')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!cleaned) {
      resolve();
      return;
    }

    const intro = `${agent.name}: `;
    const utterance = new SpeechSynthesisUtterance((intro + cleaned).slice(0, 750));
    const profile = AGENT_VOICE_PROFILE[agent.id] ?? { pitch: 1.0, rate: 1.0 };

    utterance.pitch = profile.pitch;
    utterance.rate = Math.max(0.75, Math.min(1.4, baseRate * profile.rate));

    const voices = listSpeechVoices();
    const indianOrEn = voices.filter((v) =>
      v.lang.startsWith('hi') || v.lang.startsWith('en-IN') || v.lang.startsWith('en-GB') || v.lang.startsWith('en-US')
    );
    if (indianOrEn.length > 0) {
      const idx = Object.keys(AGENT_VOICE_PROFILE).indexOf(agent.id) % indianOrEn.length;
      utterance.voice = indianOrEn[Math.max(0, idx)];
    }

    let finished = false;
    const done = () => {
      if (finished) return;
      finished = true;
      resolve();
    };

    utterance.onend = done;
    utterance.onerror = done;
    // Safety fallback timeout so a stalled TTS engine never freezes the conference call
    window.setTimeout(done, Math.min(28000, Math.max(4000, cleaned.length * 95)));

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

  const [callState, setCallState] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>('idle');
  const [activeSpeakerId, setActiveSpeakerId] = useState<AgentId | null>('manager');
  const [speakerLine, setSpeakerLine] = useState(
    isRealAI
      ? 'Conference call LIVE with Real AI! Tap Speak (or send a message) and your team will answer aloud one by one.'
      : 'Conference call READY (Demo Mode). Tap Speak or send a command — or tap Connect Real AI above for live smart conversations.'
  );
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

      // On voice conference call, default to Core 4 unless user mentions "sab" or picks fewer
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
          setSpeakerLine(`${ag?.name ?? agentId} is preparing response...`);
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

        await speakAsAgent(ag, msg.text, settings.voiceRate, mutedRef.current);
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
    [agents, caps.speechRecognition, projectId, selectedAgentIds, sendWarRoomMessage, settings.voiceRate]
  );

  const startListening = useCallback(() => {
    setError('');
    if (!caps.speechRecognition) {
      setError('Hands-free speech recognition is unavailable in this browser. Open in Chrome for Android, or type your command below — agents will still reply aloud!');
      setCallState('idle');
      return;
    }

    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }
    stopSpeaking();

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
      setError('Could not initialize speech recognizer.');
      setCallState('idle');
      return;
    }

    recRef.current = rec;
    try {
      rec.start();
      setCallState('listening');
    } catch {
      setError('Microphone busy or permission denied. Tap Speak to try again.');
      setCallState('idle');
    }
  }, [caps.speechRecognition, runTurn]);

  useEffect(() => {
    startListeningRef.current = startListening;
  }, [startListening]);

  // Auto-greet as Boss starts the call!
  useEffect(() => {
    let cancelled = false;
    const greet = async () => {
      const mgr = agents.find((a) => a.id === 'manager');
      if (!mgr || cancelled || endedRef.current) return;
      setActiveSpeakerId('manager');
      setCallState('speaking');
      await speakAsAgent(
        mgr,
        isRealAI
          ? 'Ji Boss Piyush! Conference call live hai. Poori team sun rahi hai, command dijiye.'
          : 'Ji Boss Piyush! Team call ready hai. Koi bhi command boliye, ya upar se Real AI connect kar lijiye.',
        settings.voiceRate,
        mutedRef.current
      );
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
    // Run only once on call mount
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
    if (callState === 'speaking') {
      stopSpeaking();
    }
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
    <div className="voice-overlay" role="dialog" aria-label="Live Team Conference Call">
      {/* Top Status Strip */}
      <div className="stack gap-2" style={{ width: '100%', maxWidth: 520, alignItems: 'center', textAlign: 'center' }}>
        <div className="row-wrap" style={{ justifyContent: 'center', gap: 8 }}>
          <span className="badge badge-danger" style={{ letterSpacing: '0.04em' }}>
            ● TEAM CALL · {participants.length} ON CALL
          </span>
          {isRealAI ? (
            <span className="badge badge-success">
              <Cpu size={11} /> REAL AI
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
              DEMO · Tap to Connect Real AI
            </button>
          )}
        </div>

        {/* Participant Avatars Grid */}
        <div className="row-wrap" style={{ justifyContent: 'center', gap: 6, maxWidth: 460 }}>
          {participants.slice(0, 13).map((ag) => {
            const isTalking = activeSpeakerId === ag.id && callState === 'speaking';
            const isFocused = activeSpeakerId === ag.id;
            return (
              <div
                key={ag.id}
                title={`${ag.name} (${ag.role})`}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: isTalking ? 'rgba(34,197,94,0.2)' : isFocused ? 'var(--accent-soft)' : 'var(--bg-elevated)',
                  border: `1.5px solid ${isTalking ? 'var(--success)' : isFocused ? 'var(--accent)' : 'var(--border-subtle)'}`,
                  transform: isTalking ? 'scale(1.14)' : 'scale(1)',
                  transition: 'all 180ms ease',
                }}
              >
                <AgentIcon icon={ag.icon} size={15} color={isTalking ? 'var(--success)' : ag.accentHex} />
              </div>
            );
          })}
        </div>
      </div>

      {/* Center Active Speaker Orb & Transcript */}
      <div className="stack gap-3" style={{ alignItems: 'center', width: '100%', maxWidth: 480 }}>
        <div className="voice-orb-wrap" style={{ width: 132, height: 132 }}>
          <div className={`voice-orb-ring ${callState === 'listening' || callState === 'thinking' ? 'active' : ''} ${callState === 'speaking' ? 'speaking' : ''}`} />
          <div className="voice-orb" style={{ width: 88, height: 88 }}>
            <AgentIcon icon={activeAgent.icon} size={34} color={callState === 'speaking' ? 'var(--success)' : activeAgent.accentHex} />
          </div>
        </div>

        <div style={{ textAlign: 'center' }}>
          <strong style={{ fontSize: '1.05rem', color: callState === 'speaking' ? 'var(--success)' : 'var(--text-primary)' }}>
            {activeAgent.name} {turnProgress ? `(${turnProgress.index}/${turnProgress.total})` : ''}
          </strong>
          <div style={{ fontSize: '0.78rem', color: callState === 'listening' ? 'var(--accent)' : 'var(--text-secondary)', marginTop: 2 }}>
            {callState === 'listening'
              ? '🎙 Sun rahe hain Boss — boliye...'
              : callState === 'thinking'
                ? 'Soch rahe hain...'
                : callState === 'speaking'
                  ? '🔊 Bol rahe hain...'
                  : 'Ready — Mic dabao ya type karo'}
          </div>
        </div>

        {error && (
          <div className="row gap-2" style={{ padding: '8px 12px', borderRadius: 10, background: 'var(--danger-soft)', color: '#fca5a5', fontSize: '0.76rem', width: '100%' }}>
            <AlertCircle size={15} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <div className="card-compact" style={{ width: '100%', maxHeight: 140, overflowY: 'auto', textAlign: 'center', background: '#12151d' }}>
          {userHeard && (
            <p style={{ fontSize: '0.76rem', color: 'var(--accent)', marginBottom: 6 }}>
              Boss Piyush: “{userHeard}”
            </p>
          )}
          <p style={{ fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.45, whiteSpace: 'pre-wrap' }}>
            {speakerLine.slice(0, 360)}
          </p>
        </div>

        {/* Backup inline command bar right on the call */}
        <form onSubmit={handleTypedSubmit} className="row gap-2" style={{ width: '100%' }}>
          <input
            className="input"
            style={{ minHeight: 40, fontSize: '0.82rem' }}
            placeholder="Ya yahan likho: Sab report do..."
            value={typedCmd}
            onChange={(e) => setTypedCmd(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm" style={{ minHeight: 40 }} disabled={!typedCmd.trim() || callState === 'thinking'}>
            <Send size={15} />
          </button>
        </form>
      </div>

      {/* Bottom Call Controls */}
      <div className="stack gap-2" style={{ alignItems: 'center' }}>
        <div className="row gap-4" style={{ alignItems: 'center' }}>
          <button
            type="button"
            className="btn-icon outlined"
            style={{ width: 52, height: 52, borderRadius: '50%' }}
            onClick={() => {
              const next = !muted;
              setMuted(next);
              if (next) stopSpeaking();
            }}
            aria-label={muted ? 'Unmute team audio' : 'Mute team audio'}
          >
            {muted ? <VolumeX size={21} color="var(--danger)" /> : <Volume2 size={21} />}
          </button>

          <button
            type="button"
            style={{
              width: 68,
              height: 68,
              borderRadius: '50%',
              background: callState === 'listening' ? 'var(--danger)' : 'var(--accent)',
              color: callState === 'listening' ? '#fff' : '#0b0c0f',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--shadow-lg)',
            }}
            onClick={handleToggleMic}
            disabled={callState === 'thinking'}
            aria-label="Speak to team"
          >
            {callState === 'listening' ? <MicOff size={26} /> : <Mic size={26} />}
          </button>

          <button
            type="button"
            className="btn-icon outlined"
            style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--danger-soft)', borderColor: 'rgba(239,68,68,0.35)' }}
            onClick={() => {
              stopAll();
              onClose();
            }}
            aria-label="End conference call"
          >
            <PhoneOff size={21} color="#fca5a5" />
          </button>
        </div>

        <label className="row gap-2" style={{ fontSize: '0.73rem', color: 'var(--text-muted)', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={autoListen}
            disabled={!caps.speechRecognition}
            onChange={(e) => setAutoListen(e.target.checked)}
          />
          Auto-listen after team finishes speaking
        </label>
      </div>
    </div>
  );
};
