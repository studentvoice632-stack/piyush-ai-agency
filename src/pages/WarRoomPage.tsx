import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cpu,
  Mic,
  MicOff,
  PhoneCall,
  Send,
  Square,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { AgentIcon } from '../components/Icons';
import { TeamCallOverlay } from '../components/TeamCallOverlay';
import { RealAISetupModal } from '../components/RealAISetupModal';
import { getActiveProvider } from '../services/aiProvider';
import {
  createSpeechRecognizer,
  getVoiceCapabilities,
  speakText,
  stopSpeaking,
  type SpeechRecognitionInstance,
} from '../services/voice';
import type { AgentId } from '../types/agency';

const PRESETS: { id: string; label: string; filter: (dept: string, id: AgentId) => boolean }[] = [
  { id: 'all', label: 'All Team', filter: () => true },
  { id: 'core', label: 'Core (Mgr+Strategy)', filter: (d) => d === 'Command' || d === 'Strategy' },
  { id: 'production', label: 'Production', filter: (d) => d === 'Production' },
  { id: 'post', label: 'Post-Prod', filter: (d) => d === 'Post-Production' },
  { id: 'growth', label: 'Growth', filter: (d) => d === 'Growth' },
];

export const WarRoomPage: React.FC = () => {
  const {
    agents,
    projects,
    warRoomMessages,
    settings,
    sendWarRoomMessage,
    clearWarRoom,
    navigate,
    toast,
  } = useAgency();

  const caps = getVoiceCapabilities();
  const enabledAgents = agents.filter((a) => a.enabled);

  const [selectedIds, setSelectedIds] = useState<AgentId[]>(() =>
    enabledAgents.map((a) => a.id)
  );
  // STRICT 1-SPEAKER LOCK in Group Chat too — never flood 10-13 replies unless Boss asks everyone!
  const [focusedAgentId, setFocusedAgentId] = useState<AgentId>('manager');
  const [activePreset, setActivePreset] = useState<string>('all');
  const [projectId, setProjectId] = useState<string>(projects[0]?.id ?? '');
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState<{ agentName: string; index: number; total: number } | null>(null);
  const [listening, setListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [showAgentPicker, setShowAgentPicker] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [aiSetupOpen, setAiSetupOpen] = useState(false);
  const isRealAI = settings.operatingMode === 'real_ai' && !!getActiveProvider(settings);

  const stopRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [warRoomMessages.length, progress?.index]);

  useEffect(() => {
    return () => {
      stopRef.current = true;
      try {
        recRef.current?.abort();
      } catch {
        // ignore
      }
      stopSpeaking();
    };
  }, []);

  const applyPreset = (presetId: string) => {
    const p = PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setActivePreset(presetId);
    setSelectedIds(enabledAgents.filter((a) => p.filter(a.department, a.id)).map((a) => a.id));
  };

  const toggleAgent = (id: AgentId) => {
    setActivePreset('custom');
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const insertMention = (id: AgentId) => {
    setFocusedAgentId(id);
    const tag = `@${id}`;
    setText((prev) => (prev.includes(tag) ? prev : `${prev ? `${prev} ` : ''}${tag} `));
  };

  const handleSend = async (e?: React.FormEvent, voiceText?: string) => {
    e?.preventDefault();
    const msg = (voiceText ?? text).trim();
    if (!msg || sending) return;

    stopRef.current = false;
    setSending(true);
    setText('');

    try {
      const replies = await sendWarRoomMessage({
        text: msg,
        targetAgentIds: selectedIds.length > 0 ? selectedIds : enabledAgents.map((a) => a.id),
        focusedAgentId,
        projectId: projectId || null,
        isVoiceTranscript: !!voiceText,
        onProgress: (agentId, index, total) => {
          const ag = agents.find((a) => a.id === agentId);
          setProgress({ agentName: ag ? `${ag.name} (${ag.code})` : agentId, index, total });
        },
        shouldStop: () => stopRef.current,
      });
      if (replies.length === 1 && replies[0].agentId) {
        setFocusedAgentId(replies[0].agentId);
      }
    } finally {
      setSending(false);
      setProgress(null);
    }
  };

  const toggleDictation = () => {
    if (!caps.speechRecognition) {
      toast('Speech-to-text unavailable in this browser. Try Chrome on Android.', 'warning');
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
    const rec = createSpeechRecognizer({
      lang: 'en-IN',
      continuous: false,
      interimResults: true,
      onInterim: (txt) => setText(txt),
      onFinal: (finalText) => {
        setText(finalText);
        setListening(false);
      },
      onError: (msg) => {
        toast(msg, 'warning');
        setListening(false);
      },
      onEnd: () => setListening(false),
    });
    if (!rec) return;
    recRef.current = rec;
    try {
      rec.start();
      setListening(true);
    } catch {
      toast('Could not start microphone.', 'error');
      setListening(false);
    }
  };

  const handleSpeakToggle = (msgId: string, content: string) => {
    if (!caps.speechSynthesis) {
      toast('Text-to-speech not supported in this browser.', 'warning');
      return;
    }
    if (speakingMsgId === msgId) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    speakText(content, {
      rate: settings.voiceRate,
      pitch: settings.voicePitch,
      voiceName: settings.voiceName,
      onStart: () => setSpeakingMsgId(msgId),
      onEnd: () => setSpeakingMsgId(null),
    });
  };

  const showRateLimitNote = settings.operatingMode === 'real_ai' && selectedIds.length > 4;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* War Room Header Controls */}
      <div className="chat-topbar" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}>
        <div className="row-between">
          <div className="row gap-2" style={{ minWidth: 0 }}>
            <div className="agent-avatar sm" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
              <Users size={17} color="var(--accent)" />
            </div>
            <div style={{ minWidth: 0 }}>
              <strong style={{ fontSize: '0.88rem', display: 'block' }}>Team War Room · Group Chat</strong>
              <select
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                aria-label="Focused project"
                style={{ background: 'transparent', color: 'var(--text-muted)', border: 'none', fontSize: '0.71rem', padding: 0, maxWidth: 220 }}
              >
                <option value="" style={{ background: '#12141a' }}>All agency context</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id} style={{ background: '#12141a' }}>
                    {p.code}: {p.title.slice(0, 26)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="row gap-2">
            <button
              type="button"
              className="btn btn-sm btn-success"
              style={{ minHeight: 34, fontSize: '0.74rem', padding: '0 11px' }}
              onClick={() => setCallOpen(true)}
            >
              <PhoneCall size={14} /> Call Team
            </button>
            <button
              type="button"
              className="btn btn-sm btn-secondary"
              style={{ minHeight: 34, fontSize: '0.72rem', padding: '0 10px' }}
              onClick={() => setShowAgentPicker((v) => !v)}
            >
              {selectedIds.length}
            </button>
            <button
              type="button"
              className="btn-icon"
              style={{ width: 32, height: 32 }}
              onClick={() => {
                if (warRoomMessages.length && window.confirm('Clear all Team War Room messages?')) {
                  clearWarRoom();
                }
              }}
              aria-label="Clear War Room"
              title="Clear War Room history"
            >
              <Trash2 size={15} />
            </button>
          </div>
        </div>

        {!isRealAI && (
          <button
            type="button"
            className="row-between"
            style={{
              width: '100%',
              padding: '7px 10px',
              borderRadius: 9,
              background: 'rgba(34,197,94,0.1)',
              border: '1px solid rgba(34,197,94,0.28)',
              fontSize: '0.73rem',
              color: '#86efac',
              textAlign: 'left',
            }}
            onClick={() => setAiSetupOpen(true)}
          >
            <span className="row gap-2">
              <Cpu size={14} />
              <strong>Want REAL AI?</strong> Paste free Gemini/Groq key (30 sec)
            </span>
            <span style={{ fontWeight: 700 }}>Setup →</span>
          </button>
        )}

        {/* 1-to-1 Speaker Lock Bar — Sirf selected agent sunega! */}
        <div className="stack gap-1">
          <div className="row-between" style={{ fontSize: '0.7rem', color: '#67e8f9', fontWeight: 700 }}>
            <span>🔒 Sirf sun rahe hain: <strong style={{ color: '#fff' }}>{agents.find((a) => a.id === focusedAgentId)?.name ?? 'AI Manager'}</strong></span>
            <span style={{ color: 'var(--text-muted)', fontWeight: 500 }}>Sabse poochne ke liye likho "sab report do"</span>
          </div>
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 3 }}>
            {enabledAgents.map((a) => {
              const locked = focusedAgentId === a.id;
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => setFocusedAgentId(a.id)}
                  style={{
                    flexShrink: 0,
                    padding: '5px 10px',
                    borderRadius: 99,
                    fontSize: '0.71rem',
                    fontWeight: locked ? 700 : 500,
                    border: `1px solid ${locked ? '#22d3ee' : 'rgba(255,255,255,0.1)'}`,
                    background: locked ? 'rgba(34,211,238,0.18)' : 'rgba(255,255,255,0.04)',
                    color: locked ? '#67e8f9' : 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {locked ? '🔒 ' : ''}{a.name}
                </button>
              );
            })}
          </div>
        </div>

        {/* Preset Group Tabs (used only when Boss explicitly asks "sab report do") */}
        <div className="tabs" style={{ marginBottom: 0 }}>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`tab-btn ${activePreset === p.id ? 'active' : ''}`}
              style={{ padding: '5px 11px', fontSize: '0.72rem' }}
              onClick={() => applyPreset(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Optional Individual Agent Toggle Drawer */}
        {showAgentPicker && (
          <div className="row-wrap" style={{ gap: 6, paddingTop: 2 }}>
            {enabledAgents.map((a) => {
              const active = selectedIds.includes(a.id);
              return (
                <button
                  key={a.id}
                  type="button"
                  className={`badge ${active ? 'badge-accent' : 'badge-neutral'}`}
                  style={{ cursor: 'pointer', padding: '5px 9px' }}
                  onClick={() => toggleAgent(a.id)}
                >
                  {active ? '✓ ' : ''}{a.name}
                </button>
              );
            })}
          </div>
        )}

        {showRateLimitNote && (
          <div className="row gap-2" style={{ fontSize: '0.72rem', color: '#fde68a', background: 'var(--warning-soft)', padding: '6px 10px', borderRadius: 8 }}>
            <AlertTriangle size={14} style={{ flexShrink: 0 }} />
            <span>Real AI Mode: {selectedIds.length} agents selected = {selectedIds.length} API calls. Use @mentions or a department preset to save free-tier quota.</span>
          </div>
        )}
      </div>

      {/* Group Messages Thread */}
      <div className="chat-messages">
        {warRoomMessages.length === 0 && (
          <div className="empty-state" style={{ marginTop: 18 }}>
            <div className="empty-state-icon"><Users size={22} color="var(--accent)" /></div>
            <h3>Sabse Ek Saath Baat Karein</h3>
            <p style={{ fontSize: '0.82rem', maxWidth: 360 }}>
              Send one message to the whole agency ({enabledAgents.length} agents) or pick a department preset. You can also tag specific agents like <strong>@strategist</strong> or <strong>@editor</strong>!
            </p>
            <div className="row-wrap" style={{ justifyContent: 'center', marginTop: 6 }}>
              {[
                'Sab log report do',
                'Research tum apna kaam kiye?',
                'Research complete karo',
                'Strategist script likho',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className="tab-btn"
                  style={{ fontSize: '0.72rem', padding: '6px 11px' }}
                  onClick={() => handleSend(undefined, sample)}
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        )}

        {warRoomMessages.map((msg) => {
          const isOwner = msg.sender === 'owner';
          const ag = msg.agentId ? agents.find((a) => a.id === msg.agentId) : null;
          const sourceBadge =
            msg.source === 'real_ai'
              ? { label: msg.providerLabel || 'REAL AI', cls: 'badge-success' }
              : msg.source === 'demo_simulated'
                ? { label: 'DEMO', cls: 'badge-warning' }
                : msg.source === 'manual_template'
                  ? { label: 'MANUAL', cls: 'badge-info' }
                  : null;

          return (
            <div key={msg.id} className={`msg-row ${isOwner ? 'user' : 'agent'}`}>
              {!isOwner && ag && (
                <button
                  type="button"
                  className="row gap-2"
                  style={{ marginBottom: 4, fontSize: '0.73rem', color: 'var(--text-secondary)' }}
                  onClick={() => navigate({ name: 'agent_chat', agentId: ag.id })}
                >
                  <AgentIcon icon={ag.icon} size={13} color={ag.accentHex} />
                  <strong style={{ color: ag.accentHex }}>{ag.name}</strong>
                  <span className="mono" style={{ color: 'var(--text-muted)', fontSize: '0.66rem' }}>{ag.code}</span>
                </button>
              )}

              <div className={`msg-bubble ${isOwner ? 'user' : 'agent'}`}>
                {msg.text}
              </div>

              <div className="msg-meta">
                {isOwner && msg.targetAgentIds && (
                  <span>To {msg.targetAgentIds.length === enabledAgents.length ? 'All Team' : `${msg.targetAgentIds.length} agent(s)`}</span>
                )}
                {msg.isVoiceTranscript && <span>🎙 Voice</span>}
                {sourceBadge && (
                  <span className={`badge ${sourceBadge.cls}`} style={{ fontSize: '0.59rem', padding: '1px 6px' }}>
                    {sourceBadge.label}
                  </span>
                )}
                <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                {!isOwner && caps.speechSynthesis && (
                  <button
                    type="button"
                    onClick={() => handleSpeakToggle(msg.id, msg.text)}
                    style={{ color: speakingMsgId === msg.id ? 'var(--success)' : 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                  >
                    {speakingMsgId === msg.id ? <VolumeX size={13} /> : <Volume2 size={13} />}
                    {speakingMsgId === msg.id ? 'Stop' : 'Listen'}
                  </button>
                )}
              </div>
            </div>
          );
        })}

        {sending && progress && (
          <div className="card-compact row-between" style={{ background: 'var(--bg-elevated)', alignSelf: 'flex-start', gap: 12 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--accent)' }}>
              {progress.agentName} replying ({progress.index}/{progress.total})...
            </span>
            <button
              type="button"
              className="btn btn-danger btn-sm"
              style={{ minHeight: 28, padding: '0 10px' }}
              onClick={() => {
                stopRef.current = true;
              }}
            >
              <Square size={11} /> Stop
            </button>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Composer with One-Tap Boss Commands & @Mention Bar */}
      <form className="chat-composer" onSubmit={handleSend}>
        <div className="tabs" style={{ marginBottom: 0 }}>
          {[
            { label: '⚡ Sab Report', cmd: 'Sab log report do' },
            { label: '🔍 Research?', cmd: 'Research tum apna kaam kiye?' },
            { label: '✅ Research Karo', cmd: 'Research complete karo' },
            { label: '✍️ Script Likho', cmd: 'Strategist script likho' },
            { label: '🎙 Voice?', cmd: 'Voice recording status batao' },
            { label: '🛡 Audit Karo', cmd: 'Auditor final audit karo' },
          ].map((q) => (
            <button
              key={q.label}
              type="button"
              className="tab-btn"
              style={{ padding: '4px 10px', fontSize: '0.69rem', borderColor: 'var(--accent-border)', color: 'var(--accent)' }}
              onClick={() => handleSend(undefined, q.cmd)}
              disabled={sending}
            >
              {q.label}
            </button>
          ))}
          {enabledAgents.map((a) => (
            <button
              key={a.id}
              type="button"
              className="tab-btn"
              style={{ padding: '4px 9px', fontSize: '0.69rem' }}
              onClick={() => insertMention(a.id)}
            >
              @{a.id}
            </button>
          ))}
        </div>

        <div className="composer-row">
          <textarea
            className="composer-input"
            rows={1}
            placeholder={
              listening
                ? 'Bol rahe ho... sun raha hoon'
                : 'Likho ya bolo... (@name ya sab)'
            }
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
          />

          <button
            type="button"
            className="btn-icon outlined"
            onClick={toggleDictation}
            style={{
              flexShrink: 0,
              background: listening ? 'var(--danger)' : undefined,
              color: listening ? '#fff' : caps.speechRecognition ? 'var(--accent)' : 'var(--text-muted)',
            }}
            aria-label="Voice input microphone"
          >
            {listening ? <MicOff size={18} /> : <Mic size={18} />}
          </button>

          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: 44, height: 44, minHeight: 44, padding: 0, borderRadius: '50%', flexShrink: 0 }}
            disabled={sending || !text.trim()}
            aria-label="Send to team"
          >
            <Send size={17} />
          </button>
        </div>
      </form>

      {callOpen && (
        <TeamCallOverlay
          projectId={projectId || null}
          selectedAgentIds={selectedIds}
          onClose={() => setCallOpen(false)}
          onOpenRealAISetup={() => setAiSetupOpen(true)}
        />
      )}

      {aiSetupOpen && <RealAISetupModal onClose={() => setAiSetupOpen(false)} />}
    </div>
  );
};
