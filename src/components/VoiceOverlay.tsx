import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneOff, Volume2, VolumeX, AlertCircle } from 'lucide-react';
import type { AgentConfig } from '../types/agency';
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
import { AgentIcon } from './Icons';

interface VoiceOverlayProps {
  agent: AgentConfig;
  projectId?: string | null;
  onClose: () => void;
}

export const VoiceOverlay: React.FC<VoiceOverlayProps> = ({ agent, projectId, onClose }) => {
  const { sendChatMessage, settings } = useAgency();
  const caps = getVoiceCapabilities();
  const voiceProfile = getAgentVoiceProfile(agent.id);

  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [muted, setMuted] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [lastSpoken, setLastSpoken] = useState('');
  const [agentText, setAgentText] = useState(`Namaste Boss Piyush! Main ${agent.name} hoon (${voiceProfile.label}). Mic dabao aur bolo!`);
  const [error, setError] = useState('');

  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const stopAll = useCallback(() => {
    try {
      recRef.current?.abort();
    } catch {
      // ignore
    }
    recRef.current = null;
    stopSpeaking();
    stopGeminiAudio();
    setListening(false);
    setSpeaking(false);
  }, []);

  useEffect(() => {
    return () => stopAll();
  }, [stopAll]);

  const handleTurn = useCallback(
    async (transcript: string) => {
      setListening(false);
      setInterimText('');
      setLastSpoken(transcript);
      setThinking(true);
      setError('');

      const reply = await sendChatMessage({
        agentId: agent.id,
        text: transcript,
        projectId,
        isVoiceTranscript: true,
      });

      setThinking(false);
      if (reply) {
        setAgentText(reply.text);
        if (!muted) {
          setSpeaking(true);
          const ttsRes = await speakWithGeminiTTS(agent.id, reply.text, settings);
          if (!ttsRes.played) {
            await speakAsAgentDeviceVoice(agent.id, reply.text, {
              rateOverride: Math.min(0.96, settings.voiceRate || 0.92),
            });
          }
          setSpeaking(false);
        }
      }
    },
    [agent.id, projectId, sendChatMessage, muted, settings]
  );

  const toggleListen = () => {
    setError('');
    if (!caps.speechRecognition) {
      setError('Speech-to-text is browser mein support nahi hai. Chrome on Android par ye full work karta hai.');
      return;
    }

    if (listening) {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      setListening(false);
      return;
    }

    stopSpeaking();
    stopGeminiAudio();
    setSpeaking(false);

    const rec = createSpeechRecognizer({
      lang: 'en-IN',
      continuous: false,
      interimResults: true,
      onInterim: (txt) => setInterimText(txt),
      onFinal: (txt) => handleTurn(txt),
      onError: (msg) => {
        setError(msg);
        setListening(false);
      },
      onEnd: () => setListening(false),
    });

    if (!rec) {
      setError('Could not initialize Speech Recognition.');
      return;
    }
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      setError('Microphone start nahi ho paya. Permission check kijiye.');
      setListening(false);
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    if (next) {
      stopSpeaking();
      stopGeminiAudio();
      setSpeaking(false);
    }
  };

  const statusLabel = thinking
    ? 'Soch rahe hain...'
    : speaking
      ? `${agent.name} bol rahe hain`
      : listening
        ? 'Sun rahe hain...'
        : 'Ready — Mic dabao';

  return (
    <div className="voice-overlay" role="dialog" aria-label={`Voice chat with ${agent.name}`}>
      <div className="stack gap-2" style={{ alignItems: 'center', textAlign: 'center' }}>
        <span className="badge badge-accent">{agent.code} · {voiceProfile.label}</span>
        <h2 style={{ fontSize: '1.35rem' }}>{agent.name}</h2>
        <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>{agent.role}</p>
      </div>

      <div className="stack gap-4" style={{ alignItems: 'center', width: '100%', maxWidth: 420 }}>
        <div className="voice-orb-wrap">
          <div className={`voice-orb-ring ${listening || thinking ? 'active' : ''} ${speaking ? 'speaking' : ''}`} />
          <div className="voice-orb">
            <AgentIcon icon={agent.icon} size={42} color={speaking ? 'var(--success)' : agent.accentHex} />
          </div>
        </div>

        <div className="row gap-2" style={{ fontSize: '0.86rem', color: listening ? 'var(--accent)' : speaking ? 'var(--success)' : 'var(--text-secondary)', fontWeight: 600 }}>
          <span className={`dot ${listening ? 'dot-warning' : speaking ? 'dot-success' : thinking ? 'dot-info' : 'dot-muted'}`} />
          {statusLabel}
        </div>

        {error && (
          <div className="row gap-2" style={{ padding: '10px 12px', borderRadius: 12, background: 'var(--danger-soft)', color: '#fca5a5', fontSize: '0.8rem', width: '100%' }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <div className="card-compact" style={{ width: '100%', maxHeight: 165, overflowY: 'auto', textAlign: 'center' }}>
          {(interimText || lastSpoken) && (
            <p style={{ fontSize: '0.78rem', color: 'var(--accent)', marginBottom: 8 }}>
              Boss Piyush: “{interimText || lastSpoken}”
            </p>
          )}
          <p style={{ fontSize: '0.86rem', color: 'var(--text-primary)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
            {agentText.slice(0, 420)}
            {agentText.length > 420 ? '…' : ''}
          </p>
        </div>
      </div>

      <div className="row gap-4" style={{ alignItems: 'center' }}>
        <button
          type="button"
          className="btn-icon outlined"
          style={{ width: 56, height: 56, borderRadius: '50%' }}
          onClick={toggleMute}
          aria-label={muted ? 'Unmute agent voice' : 'Mute agent voice'}
        >
          {muted ? <VolumeX size={22} color="var(--danger)" /> : <Volume2 size={22} />}
        </button>

        <button
          type="button"
          style={{
            width: 74,
            height: 74,
            borderRadius: '50%',
            background: listening ? 'var(--danger)' : 'var(--accent-gradient)',
            color: listening ? '#fff' : '#090a0f',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'var(--shadow-lg)',
          }}
          onClick={toggleListen}
          disabled={thinking}
          aria-label={listening ? 'Stop listening' : 'Start speaking'}
        >
          {listening ? <MicOff size={28} /> : <Mic size={28} />}
        </button>

        <button
          type="button"
          className="btn-icon outlined"
          style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--danger-soft)', borderColor: 'rgba(239,68,68,0.3)' }}
          onClick={() => {
            stopAll();
            onClose();
          }}
          aria-label="End voice conversation"
        >
          <PhoneOff size={22} color="#fca5a5" />
        </button>
      </div>
    </div>
  );
};
