import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  CheckSquare,
  Link2,
  Mic,
  MicOff,
  Paperclip,
  Search,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { AgentIcon } from '../components/Icons';
import { VoiceOverlay } from '../components/VoiceOverlay';
import {
  createSpeechRecognizer,
  getVoiceCapabilities,
  speakText,
  stopSpeaking,
  type SpeechRecognitionInstance,
} from '../services/voice';
import type { MessageAttachment } from '../types/agency';

export const AgentChatPage: React.FC = () => {
  const {
    route,
    agents,
    projects,
    messages,
    settings,
    sendChatMessage,
    clearAgentChat,
    uploadAsset,
    createTask,
    navigate,
    toast,
  } = useAgency();

  const agent = agents.find((a) => a.id === route.agentId) ?? agents[0];
  const caps = getVoiceCapabilities();

  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [projectId, setProjectId] = useState<string>(projects[0]?.id ?? '');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [voiceOverlayOpen, setVoiceOverlayOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [attachments, setAttachments] = useState<MessageAttachment[]>([]);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const agentMessages = useMemo(() => {
    const list = messages.filter((m) => m.agentId === agent.id);
    if (!searchQuery.trim()) return list;
    const q = searchQuery.toLowerCase();
    return list.filter((m) => m.text.toLowerCase().includes(q));
  }, [messages, agent.id, searchQuery]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [agentMessages.length, sending]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.abort();
      } catch {
        // ignore
      }
      stopSpeaking();
    };
  }, [agent.id]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return;

    setSending(true);
    setText('');
    const currentAttachments = [...attachments];
    setAttachments([]);

    const reply = await sendChatMessage({
      agentId: agent.id,
      text: trimmed || '[Sent attachment(s)]',
      projectId: projectId || null,
      attachments: currentAttachments.length > 0 ? currentAttachments : undefined,
    });
    setSending(false);

    if (reply && settings.voiceAutoSpeak && caps.speechSynthesis && reply.source !== 'system') {
      speakText(reply.text, {
        rate: settings.voiceRate,
        pitch: settings.voicePitch,
        voiceName: settings.voiceName,
        onStart: () => setSpeakingMsgId(reply.id),
        onEnd: () => setSpeakingMsgId(null),
      });
    }
  };

  const toggleDictation = () => {
    if (!caps.speechRecognition) {
      toast('Speech-to-text is unavailable in this browser. Try Chrome on Android.', 'warning');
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
      onInterim: (interim) => setText(interim),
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
      toast('Microphone could not start. Check permissions.', 'error');
      setListening(false);
    }
  };

  const handleFileAttach = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const cat = file.type.startsWith('video/') ? 'video' : file.type.startsWith('audio/') ? 'voice_recording' : 'reference';
      const asset = await uploadAsset({
        file,
        name: file.name,
        mimeType: file.type,
        projectId: projectId || null,
        category: cat,
        source: 'uploaded',
      });
      setAttachments((prev) => [
        ...prev,
        {
          id: asset.id,
          type: file.type.startsWith('image/')
            ? 'image'
            : file.type.startsWith('video/')
              ? 'video'
              : file.type.startsWith('audio/')
                ? 'audio'
                : 'file',
          name: file.name,
          assetId: asset.id,
          mimeType: file.type,
          sizeBytes: file.size,
        },
      ]);
    }
    toast(`${files.length} file(s) attached locally.`, 'info');
  };

  const handleAttachReelUrl = () => {
    const url = window.prompt('Paste Instagram Reel URL to reference:');
    if (!url || !url.trim()) return;
    setAttachments((prev) => [
      ...prev,
      { id: `lnk_${Date.now()}`, type: 'reel_link', name: url.trim(), url: url.trim() },
    ]);
  };

  const handleSpeakToggle = (msgId: string, content: string) => {
    if (!caps.speechSynthesis) {
      toast('Text-to-speech is not supported in this browser.', 'warning');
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

  const handleAssignTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim()) return;
    await createTask({
      projectId: projectId || null,
      assignedAgentId: agent.id,
      assignedBy: 'owner',
      title: taskTitle.trim(),
      description: taskDesc.trim() || `Direct task from ${agent.name} chat.`,
      priority: 'High',
    });
    setTaskTitle('');
    setTaskDesc('');
    setTaskModalOpen(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Chat Context Bar */}
      <div className="chat-topbar">
        <div className="row gap-2" style={{ minWidth: 0, flex: 1 }}>
          <button
            className="agent-avatar sm"
            onClick={() => navigate({ name: 'agent_profile', agentId: agent.id })}
            title="View Agent Profile"
          >
            <AgentIcon icon={agent.icon} size={17} color={agent.accentHex} />
          </button>
          <div style={{ minWidth: 0 }}>
            <div className="row gap-2" style={{ gap: 6 }}>
              <strong style={{ fontSize: '0.86rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {agent.name}
              </strong>
              <span className="mono badge badge-neutral" style={{ fontSize: '0.62rem' }}>{agent.code}</span>
            </div>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              aria-label="Focused project context"
              style={{
                background: 'transparent',
                color: 'var(--text-muted)',
                border: 'none',
                fontSize: '0.71rem',
                maxWidth: 200,
                padding: 0,
              }}
            >
              <option value="" style={{ background: '#12141a' }}>No focused project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id} style={{ background: '#12141a' }}>
                  {p.code}: {p.title.slice(0, 28)}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="row gap-1">
          <button
            className="btn-icon"
            onClick={() => setVoiceOverlayOpen(true)}
            title="Open Full Voice Chat Mode"
            aria-label="Start voice chat mode"
            style={{ color: 'var(--accent)' }}
          >
            <AudioLines size={20} />
          </button>
          <button className="btn-icon" onClick={() => setTaskModalOpen(true)} title="Assign task to this agent" aria-label="Assign task">
            <CheckSquare size={18} />
          </button>
          <button className="btn-icon" onClick={() => setSearchOpen((v) => !v)} title="Search chat history" aria-label="Search messages">
            <Search size={18} />
          </button>
          <button
            className="btn-icon"
            onClick={() => {
              if (window.confirm(`Clear conversation history with ${agent.name}?`)) {
                clearAgentChat(agent.id);
              }
            }}
            title="Clear chat history"
            aria-label="Clear chat history"
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      {searchOpen && (
        <div style={{ padding: '8px 14px', background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border-subtle)' }}>
          <input
            className="input"
            style={{ minHeight: 36, fontSize: '0.82rem' }}
            placeholder="Search conversation history..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            autoFocus
          />
        </div>
      )}

      {/* Messages Stream */}
      <div className="chat-messages">
        {agentMessages.length === 0 && (
          <div className="empty-state" style={{ marginTop: 24 }}>
            <div className="empty-state-icon">
              <AgentIcon icon={agent.icon} size={22} color={agent.accentHex} />
            </div>
            <h3>Direct line to {agent.name}</h3>
            <p style={{ fontSize: '0.82rem', maxWidth: 320 }}>
              {agent.role}. Type or tap the microphone to speak directly. Every message is saved locally in IndexedDB.
            </p>
            <button className="btn btn-secondary btn-sm" onClick={() => setVoiceOverlayOpen(true)}>
              <AudioLines size={15} /> Launch Voice Chat Mode
            </button>
          </div>
        )}

        {agentMessages.map((msg) => {
          const isOwner = msg.sender === 'owner';
          const isSystem = msg.sender === 'system';
          const sourceBadge =
            msg.source === 'real_ai'
              ? { label: msg.providerLabel || 'REAL AI', cls: 'badge-success' }
              : msg.source === 'demo_simulated'
                ? { label: 'DEMO SIMULATED', cls: 'badge-warning' }
                : msg.source === 'manual_template'
                  ? { label: 'MANUAL TEMPLATE', cls: 'badge-info' }
                  : null;

          return (
            <div key={msg.id} className={`msg-row ${isSystem ? 'system' : isOwner ? 'user' : 'agent'}`}>
              <div className={`msg-bubble ${isSystem ? 'system' : isOwner ? 'user' : 'agent'}`}>
                {msg.text}
                {msg.attachments && msg.attachments.length > 0 && (
                  <div className="row-wrap" style={{ marginTop: 8, gap: 6 }}>
                    {msg.attachments.map((att) => (
                      <span
                        key={att.id}
                        className="badge"
                        style={{ background: 'rgba(0,0,0,0.22)', color: 'inherit', fontSize: '0.68rem' }}
                      >
                        <Paperclip size={11} /> {att.name.slice(0, 30)}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {!isSystem && (
                <div className="msg-meta">
                  {msg.isVoiceTranscript && <span>🎙 Voice</span>}
                  {sourceBadge && <span className={`badge ${sourceBadge.cls}`} style={{ fontSize: '0.6rem', padding: '1px 6px' }}>{sourceBadge.label}</span>}
                  <span>{new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                  {!isOwner && caps.speechSynthesis && (
                    <button
                      onClick={() => handleSpeakToggle(msg.id, msg.text)}
                      aria-label={speakingMsgId === msg.id ? 'Stop speaking' : 'Play message audio'}
                      style={{ color: speakingMsgId === msg.id ? 'var(--success)' : 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                    >
                      {speakingMsgId === msg.id ? <VolumeX size={13} /> : <Volume2 size={13} />}
                      {speakingMsgId === msg.id ? 'Stop' : 'Listen'}
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {sending && (
          <div className="msg-row agent">
            <div className="msg-bubble agent" style={{ color: 'var(--text-muted)', fontSize: '0.82rem' }}>
              {agent.name} is preparing response...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer */}
      <form className="chat-composer" onSubmit={handleSend}>
        {attachments.length > 0 && (
          <div className="row-wrap">
            {attachments.map((att) => (
              <span key={att.id} className="badge badge-neutral" style={{ gap: 5 }}>
                <Paperclip size={11} /> {att.name.slice(0, 22)}
                <button type="button" onClick={() => setAttachments((p) => p.filter((x) => x.id !== att.id))}>
                  <X size={11} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="composer-row">
          <label className="btn-icon outlined" title="Attach image, video, or audio" style={{ cursor: 'pointer', flexShrink: 0 }}>
            <Paperclip size={17} />
            <input type="file" multiple accept="image/*,video/*,audio/*,.txt,.md,.pdf" hidden onChange={handleFileAttach} />
          </label>
          <button
            type="button"
            className="btn-icon outlined"
            onClick={handleAttachReelUrl}
            title="Attach Reel link"
            style={{ flexShrink: 0 }}
          >
            <Link2 size={17} />
          </button>

          <textarea
            className="composer-input"
            rows={1}
            placeholder={listening ? 'Listening... speak now' : `Message ${agent.name}...`}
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
            title={caps.speechRecognition ? 'Voice dictation' : 'Voice input unsupported in this browser'}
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
            disabled={sending || (!text.trim() && attachments.length === 0)}
            aria-label="Send message"
          >
            <Send size={17} />
          </button>
        </div>
      </form>

      {voiceOverlayOpen && (
        <VoiceOverlay
          agent={agent}
          projectId={projectId || null}
          onClose={() => setVoiceOverlayOpen(false)}
        />
      )}

      {taskModalOpen && (
        <div className="modal-backdrop" onClick={() => setTaskModalOpen(false)}>
          <form className="modal-sheet stack gap-3" onClick={(e) => e.stopPropagation()} onSubmit={handleAssignTask}>
            <div className="row-between">
              <h3>Assign Task to {agent.name}</h3>
              <button type="button" className="btn-icon" onClick={() => setTaskModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="field">
              <label className="field-label">Task Title</label>
              <input className="input" value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} required placeholder="e.g., Rewrite Scene 1 hook" />
            </div>
            <div className="field">
              <label className="field-label">Instructions</label>
              <textarea className="textarea" value={taskDesc} onChange={(e) => setTaskDesc(e.target.value)} placeholder="Clear expected deliverable..." />
            </div>
            <button type="submit" className="btn btn-primary">Assign Task</button>
          </form>
        </div>
      )}
    </div>
  );
};
