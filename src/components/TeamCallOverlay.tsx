import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Cpu,
  Lock,
  Mic,
  MicOff,
  PhoneOff,
  Send,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import {
  createSpeechRecognizer,
  getAgentVoiceProfile,
  getVoiceCapabilities,
  speakAsAgentDeviceVoice,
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

interface SpokenOutcome {
  engine: 'gemini' | 'device' | 'muted' | 'skipped';
  model?: string;
  reason?: string;
}

async function speakAsAgent(
  agent: AgentConfig,
  rawText: string,
  settings: AgencySettings,
  muted: boolean,
  speedMode: 'human' | 'fast'
): Promise<SpokenOutcome> {
  if (muted) return { engine: 'muted' };

  const safeText =
    /^\s*⚠️/.test(rawText) || /HTTP\s*(503|429|404)|UNAVAILABLE|\{\s*"error"/i.test(rawText)
      ? 'Boss, AI server abhi thoda busy hai. Ek baar phir boliye.'
      : rawText;

  if (speedMode === 'human') {
    const res = await speakWithGeminiTTS(agent.id, safeText, settings);
    if (res.played) {
      return { engine: 'gemini', model: res.model };
    }
    await speakAsAgentDeviceVoice(agent.id, safeText, {
      rateOverride: Math.min(0.96, settings.voiceRate || 0.92),
    });
    return { engine: 'device', reason: res.reason };
  }

  await speakAsAgentDeviceVoice(agent.id, safeText, {
    rateOverride: Math.min(0.96, settings.voiceRate || 0.92),
  });
  return { engine: 'device', reason: 'Fast phone voice selected' };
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
  const isGeminiConnected = isRealAI && activeProvider?.id === 'gemini';

  // Speaker Lock — ONLY this 1 agent listens & replies unless Boss taps another or says "sab"!
  const [lockedAgentId, setLockedAgentId] = useState<AgentId>('manager');
  const [speedMode, setSpeedMode] = useState<'human' | 'fast'>(isGeminiConnected ? 'human' : 'fast');
  const [callState, setCallState] = useState<'idle' | 'listening' | 'thinking' | 'speaking'>('idle');
  const [activeSpeakerId, setActiveSpeakerId] = useState<AgentId | null>('manager');
  const [lastRepliedId, setLastRepliedId] = useState<AgentId | null>('manager');
  const [speakerLine, setSpeakerLine] = useState(
    'Namaste Boss Piyush! Jis agent se baat karni hai uske card par TAP karke LOCK karo — sirf wahi 1 dhyan se sunega aur jawab dega!'
  );
  const [voiceOutcome, setVoiceOutcome] = useState<SpokenOutcome | null>(null);
  const [userHeard, setUserHeard] = useState('');
  const [typedCmd, setTypedCmd] = useState('');
  const [muted, setMuted] = useState(false);
  const [autoListen, setAutoListen] = useState(false);
  const [error, setError] = useState('');
  const [turnProgress, setTurnProgress] = useState<{ index: number; total: number } | null>(null);

  const recRef = useRef<SpeechRecognitionInstance | null>(null);
  const endedRef = useRef(false);
  const mutedRef = useRef(muted);
  const autoListenRef = useRef(autoListen);
  const speedModeRef = useRef(speedMode);
  const lockedRef = useRef(lockedAgentId);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  useEffect(() => {
    autoListenRef.current = autoListen;
  }, [autoListen]);

  useEffect(() => {
    speedModeRef.current = speedMode;
  }, [speedMode]);

  useEffect(() => {
    lockedRef.current = lockedAgentId;
  }, [lockedAgentId]);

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

  const handleLockAgent = (ag: AgentConfig) => {
    stopSpeaking();
    stopGeminiAudio();
    setLockedAgentId(ag.id);
    setActiveSpeakerId(ag.id);
    setCallState('idle');
    setError('');
    setSpeakerLine(`🔒 Ab sirf ${ag.name} sun rahe hain! Jo bhi bologe, seedha ${ag.name} jawab denge — koi aur beech mein nahi bolega.`);
  };

  const runTurn = useCallback(
    async (utterance: string, fromVoice: boolean) => {
      const cleaned = utterance.trim();
      if (!cleaned || endedRef.current) return;

      stopSpeaking();
      stopGeminiAudio();
      setError('');
      setUserHeard(cleaned);
      setCallState('thinking');
      setTurnProgress(null);

      const replies = await sendWarRoomMessage({
        text: cleaned,
        targetAgentIds: selectedAgentIds.length > 0 ? selectedAgentIds : ['manager'],
        focusedAgentId: lockedRef.current,
        projectId,
        isVoiceTranscript: fromVoice,
        onProgress: (agentId, index, total) => {
          if (endedRef.current) return;
          setActiveSpeakerId(agentId);
          setTurnProgress({ index, total });
          const ag = agents.find((a) => a.id === agentId);
          setSpeakerLine(`${ag?.name ?? agentId} sun kar jawab ready kar rahe hain...`);
        },
        shouldStop: () => endedRef.current,
      });

      if (endedRef.current) return;

      // Auto-lock to the exact agent who replied when it's a 1-on-1 response
      // so follow-ups ("haan", "thoda aur batao", "chhota karo") go right back to THEM!
      if (replies.length === 1 && replies[0].agentId) {
        setLockedAgentId(replies[0].agentId);
      }

      for (let i = 0; i < replies.length; i++) {
        if (endedRef.current) break;
        const msg = replies[i];
        const ag = msg.agentId ? agents.find((a) => a.id === msg.agentId) : null;
        if (!ag) continue;

        setActiveSpeakerId(ag.id);
        setLastRepliedId(ag.id);
        setTurnProgress({ index: i + 1, total: replies.length });
        setSpeakerLine(msg.text);
        setCallState('speaking');

        const outcome = await speakAsAgent(ag, msg.text, settings, mutedRef.current, speedModeRef.current);
        if (outcome.engine !== 'muted') setVoiceOutcome(outcome);
      }

      setTurnProgress(null);
      if (endedRef.current) return;

      if (autoListenRef.current && caps.speechRecognition) {
        setCallState('listening');
        window.setTimeout(() => {
          if (!endedRef.current && autoListenRef.current) {
            startListeningRef.current();
          }
        }, 300);
      } else {
        setCallState('idle');
      }
    },
    [agents, caps.speechRecognition, projectId, selectedAgentIds, sendWarRoomMessage, settings]
  );

  const startListening = useCallback(() => {
    setError('');
    if (!caps.speechRecognition) {
      setError('Hands-free mic browser mein supported nahi hai — neeche box mein likhkar bhejo!');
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

  // Welcome greeting from AI Manager only
  useEffect(() => {
    let cancelled = false;
    const greet = async () => {
      const mgr = agents.find((a) => a.id === 'manager');
      if (!mgr || cancelled || endedRef.current) return;
      setActiveSpeakerId('manager');
      setLastRepliedId('manager');
      setCallState('speaking');
      const greeting = 'Namaste Boss Piyush. Main sun raha hoon. Jis agent se baat karni hai uska card tap kijiye, sirf wahi jawab dega.';
      setSpeakerLine(greeting);
      const outcome = await speakAsAgent(
        mgr,
        greeting,
        settings,
        mutedRef.current,
        isGeminiConnected ? 'human' : 'fast'
      );
      if (!cancelled && outcome.engine !== 'muted') setVoiceOutcome(outcome);
      if (!cancelled && !endedRef.current) {
        setCallState('idle');
      }
    };
    greet();
    return () => {
      cancelled = true;
    };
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

  const lockedAgent = agents.find((a) => a.id === lockedAgentId) ?? agents[0];
  const activeAgent = agents.find((a) => a.id === activeSpeakerId) ?? lockedAgent;
  const activeVoice = getAgentVoiceProfile(activeAgent.id);
  const participants = agents.filter((a) => selectedAgentIds.includes(a.id));

  return (
    <div
      className="voice-overlay"
      role="dialog"
      aria-label="Team Conference Call"
      style={{ padding: 'calc(12px + var(--safe-top)) 12px calc(16px + var(--safe-bottom))', gap: 9 }}
    >
      {/* Top Call Bar — Single-line crisp on 390px */}
      <div className="row-between" style={{ width: '100%', maxWidth: 640, gap: 6, flexWrap: 'nowrap' }}>
        <div className="row gap-2" style={{ minWidth: 0, flex: 1 }}>
          <span className="badge badge-danger" style={{ flexShrink: 0 }}>● LIVE · {participants.length}</span>
          <button
            type="button"
            className={`badge ${speedMode === 'human' && isGeminiConnected ? 'badge-success' : 'badge-warning'}`}
            style={{ cursor: 'pointer', flexShrink: 0 }}
            onClick={() => {
              if (!isGeminiConnected) {
                stopAll();
                onOpenRealAISetup();
                return;
              }
              setSpeedMode((m) => (m === 'human' ? 'fast' : 'human'));
            }}
          >
            {speedMode === 'human' && isGeminiConnected ? <Cpu size={11} /> : <Zap size={11} />}
            {!isGeminiConnected
              ? 'Setup Human Voice'
              : speedMode === 'human'
                ? 'Human Voice ON'
                : 'Phone Voice'}
          </button>
        </div>
        <button
          type="button"
          className="btn btn-sm btn-danger"
          style={{ minHeight: 32, padding: '0 12px', flexShrink: 0 }}
          onClick={() => {
            stopAll();
            onClose();
          }}
        >
          <PhoneOff size={14} /> Leave
        </button>
      </div>

      {/* Clear 1-to-1 Lock Banner */}
      <div
        className="row-between"
        style={{
          width: '100%',
          maxWidth: 640,
          background: 'rgba(34,211,238,0.1)',
          border: '1px solid rgba(34,211,238,0.34)',
          borderRadius: 10,
          padding: '6px 10px',
          fontSize: '0.73rem',
          gap: 6,
        }}
      >
        <span className="row gap-2" style={{ color: '#67e8f9', fontWeight: 700, minWidth: 0 }}>
          <Lock size={12} style={{ flexShrink: 0 }} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Sirf sun rahe hain: <strong style={{ color: '#fff' }}>{lockedAgent.name}</strong>
          </span>
        </span>
        <button
          type="button"
          style={{ fontSize: '0.67rem', color: '#fbbf24', fontWeight: 700, flexShrink: 0 }}
          onClick={() => runTurn('Sab report do', false)}
          disabled={callState === 'thinking'}
        >
          Sabse pucho
        </button>
      </div>

      {/* Distinct Male/Female Rectangular Zoom / Meet-Style Grid */}
      <div
        style={{
          width: '100%',
          maxWidth: 640,
          flex: 1,
          minHeight: 150,
          overflowY: 'auto',
          display: 'grid',
          gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          gap: 8,
          alignContent: 'start',
          paddingRight: 2,
        }}
      >
        {participants.map((ag) => {
          const vp = getAgentVoiceProfile(ag.id);
          const isLocked = lockedAgentId === ag.id;
          const isTalking = activeSpeakerId === ag.id && callState === 'speaking';
          const isThinking = activeSpeakerId === ag.id && callState === 'thinking';
          const isLastSpeaker = lastRepliedId === ag.id && callState === 'idle';
          const borderCol = isTalking
            ? '#22c55e'
            : isThinking
              ? '#fbbf24'
              : isLocked
                ? '#22d3ee'
                : 'rgba(255,255,255,0.09)';
          const bgCol = isTalking
            ? 'linear-gradient(145deg, rgba(34,197,94,0.2), rgba(14,17,26,0.96))'
            : isThinking
              ? 'linear-gradient(145deg, rgba(251,191,36,0.16), rgba(14,17,26,0.96))'
              : isLocked
                ? 'linear-gradient(145deg, rgba(34,211,238,0.15), rgba(14,17,26,0.96))'
                : 'var(--bg-surface)';

          return (
            <button
              key={ag.id}
              type="button"
              onClick={() => handleLockAgent(ag)}
              style={{
                background: bgCol,
                border: `${isLocked || isTalking ? '2px' : '1px'} solid ${borderCol}`,
                borderRadius: 12,
                padding: '9px 11px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 5,
                minHeight: 76,
                textAlign: 'left',
                transition: 'all 180ms ease',
              }}
            >
              <div style={{ minWidth: 0, width: '100%' }}>
                <div className="row-between" style={{ gap: 4 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: '0.84rem',
                      color: isTalking ? '#86efac' : isLocked ? '#67e8f9' : '#f8fafc',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {ag.name}
                  </div>
                  <span
                    style={{
                      fontSize: '0.62rem',
                      fontWeight: 800,
                      padding: '1px 5px',
                      borderRadius: 99,
                      flexShrink: 0,
                      background: vp.gender === 'female' ? 'rgba(244,114,182,0.18)' : 'rgba(34,211,238,0.18)',
                      color: vp.gender === 'female' ? '#f9a8d4' : '#67e8f9',
                    }}
                  >
                    {vp.gender === 'female' ? '♀' : '♂'}
                  </span>
                </div>
                <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {ag.role}
                </div>
              </div>
              <div className="row-between" style={{ width: '100%', gap: 4 }}>
                <span
                  style={{
                    fontSize: '0.63rem',
                    fontWeight: 700,
                    color: isTalking ? '#4ade80' : isThinking ? '#fbbf24' : isLocked ? '#22d3ee' : isLastSpeaker ? '#94a3b8' : 'var(--text-muted)',
                  }}
                >
                  {isTalking
                    ? '● BOL RAHE HAIN'
                    : isThinking
                      ? '● Sun rahe...'
                      : isLocked
                        ? '🔒 LOCKED'
                        : 'Tap to talk'}
                </span>
                <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>
                  {vp.gender === 'female' ? 'Female' : 'Male'}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Live Spoken Transcript Box */}
      <div
        className="card-compact stack gap-2"
        style={{ width: '100%', maxWidth: 640, background: '#0e111a', border: '1px solid var(--border-default)' }}
      >
        <div className="row-between" style={{ fontSize: '0.72rem', gap: 6 }}>
          <strong style={{ color: 'var(--accent)', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {activeAgent.name} · {activeVoice.label} {turnProgress ? `(${turnProgress.index}/${turnProgress.total})` : ''}
          </strong>
          <span style={{ flexShrink: 0, fontWeight: 700, color: callState === 'listening' ? 'var(--accent)' : callState === 'speaking' ? 'var(--success)' : 'var(--text-muted)' }}>
            {callState === 'listening' ? 'Listening...' : callState === 'thinking' ? 'Thinking...' : callState === 'speaking' ? 'Speaking...' : 'Ready'}
          </span>
        </div>

        {voiceOutcome && (
          <div
            style={{
              fontSize: '0.67rem',
              fontWeight: 600,
              color: voiceOutcome.engine === 'gemini' ? '#86efac' : '#fde68a',
            }}
          >
            {voiceOutcome.engine === 'gemini'
              ? `🎙 Real Human Voice active (${voiceOutcome.model ?? 'gemini-3.8-flash-lite-tts'})`
              : `ℹ Calm Phone Voice (${voiceOutcome.reason ?? 'fallback'})`}
          </div>
        )}

        {userHeard && (
          <div style={{ fontSize: '0.74rem', color: '#fde68a' }}>
            Boss Piyush: “{userHeard}”
          </div>
        )}
        <div style={{ fontSize: '0.84rem', color: 'var(--text-primary)', lineHeight: 1.5, maxHeight: 84, overflowY: 'auto' }}>
          {speakerLine}
        </div>
        {error && (
          <div className="row gap-2" style={{ color: '#fca5a5', fontSize: '0.72rem' }}>
            <AlertCircle size={13} style={{ flexShrink: 0 }} />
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
            placeholder={`${lockedAgent.name} se baat karo...`}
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
              background: callState === 'listening' ? 'var(--danger)' : undefined,
              color: callState === 'listening' ? '#fff' : undefined,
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
