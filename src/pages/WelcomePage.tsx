import React, { useState } from 'react';
import { CheckCircle2, Cpu, FlaskConical, Mic, Wrench, ArrowRight } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { getVoiceCapabilities } from '../services/voice';
import type { OperatingMode } from '../types/agency';

export const WelcomePage: React.FC = () => {
  const { settings, completeOnboarding } = useAgency();
  const caps = getVoiceCapabilities();

  const [ownerName, setOwnerName] = useState(settings.ownerName || 'Piyush');
  const [agencyName, setAgencyName] = useState(settings.agencyName || 'PIYUSH AI AGENCY');
  const [niche, setNiche] = useState(settings.defaultNiche);
  const [mode, setMode] = useState<OperatingMode>('demo');
  const [loadDemoData, setLoadDemoData] = useState(true);
  const [busy, setBusy] = useState(false);

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await completeOnboarding({
        ownerName,
        agencyName,
        mode,
        loadDemoData: mode === 'demo' ? loadDemoData : false,
        niche,
      });
    } finally {
      setBusy(false);
    }
  };

  const modes: { id: OperatingMode; title: string; badge: string; desc: string; icon: React.ReactNode }[] = [
    {
      id: 'demo',
      title: 'Demo Mode (Recommended to Explore)',
      badge: 'Simulated · ₹0',
      desc: 'Loads a clearly labeled sample Reel project (REEL-001) and simulated per-agent responses so you can test every feature immediately without any API key.',
      icon: <FlaskConical size={20} color="var(--warning)" />,
    },
    {
      id: 'manual',
      title: 'Manual Mode (Zero AI APIs)',
      badge: 'Offline-Ready · ₹0',
      desc: 'Use structured templates, voice recording studio, media library, video storyboard editor, approvals, and publishing checklists with zero AI calls.',
      icon: <Wrench size={20} color="var(--info)" />,
    },
    {
      id: 'real_ai',
      title: 'Real AI Mode (Bring Your Free Key)',
      badge: 'Live Provider',
      desc: 'Connect Google Gemini free tier, Groq, OpenRouter (:free), or local Ollama directly from your browser. Keys are never hardcoded or uploaded to us.',
      icon: <Cpu size={20} color="var(--success)" />,
    },
  ];

  return (
    <div className="welcome-screen">
      <form className="welcome-card stack gap-5" onSubmit={handleLaunch}>
        <div className="row gap-3">
          <div className="brand-mark" style={{ width: 52, height: 52, borderRadius: 14 }}>
            <img src="./icon-192.png" alt="PIYUSH AI AGENCY" />
          </div>
          <div>
            <h1 style={{ fontSize: '1.4rem' }}>PIYUSH AI AGENCY</h1>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Your zero-budget, mobile-first AI Instagram production team
            </p>
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <label className="field-label" htmlFor="w-owner">Founder / Owner Name</label>
            <input
              id="w-owner"
              className="input"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Piyush"
              required
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="w-niche">Default Content Niche</label>
            <input
              id="w-niche"
              className="input"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
              placeholder="e.g., AI, Tech, Motivation"
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="w-agency">Agency Name</label>
          <input
            id="w-agency"
            className="input"
            value={agencyName}
            onChange={(e) => setAgencyName(e.target.value)}
            required
          />
        </div>

        <div className="stack gap-2">
          <span className="field-label">Choose Starting Operating Mode</span>
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              className={`mode-option ${mode === m.id ? 'selected' : ''}`}
              onClick={() => setMode(m.id)}
            >
              <span style={{ flexShrink: 0, marginTop: 2 }}>{m.icon}</span>
              <div className="stack gap-2" style={{ flex: 1, gap: 4 }}>
                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <strong style={{ fontSize: '0.88rem' }}>{m.title}</strong>
                  <span className="badge badge-neutral">{m.badge}</span>
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.45 }}>{m.desc}</p>
              </div>
            </button>
          ))}
        </div>

        {mode === 'demo' && (
          <label className="row gap-2" style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={loadDemoData}
              onChange={(e) => setLoadDemoData(e.target.checked)}
              style={{ width: 17, height: 17, accentColor: 'var(--accent)' }}
            />
            Load sample project (REEL-001) clearly labeled as Demo Mode data
          </label>
        )}

        <div className="card-compact" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
          <div className="row gap-2" style={{ fontSize: '0.76rem', fontWeight: 600, marginBottom: 8, color: 'var(--text-secondary)' }}>
            <Mic size={14} /> Browser Capability Check
          </div>
          <div className="row-wrap" style={{ gap: 8 }}>
            <span className={`badge ${caps.mediaRecorder ? 'badge-success' : 'badge-warning'}`}>
              <CheckCircle2 size={11} /> Audio Rec: {caps.mediaRecorder ? 'Ready' : 'Fallback Upload'}
            </span>
            <span className={`badge ${caps.speechRecognition ? 'badge-success' : 'badge-warning'}`}>
              Voice Input: {caps.speechRecognition ? 'Supported' : 'Type Fallback'}
            </span>
            <span className={`badge ${caps.speechSynthesis ? 'badge-success' : 'badge-warning'}`}>
              Voice Output: {caps.speechSynthesis ? 'Supported' : 'Text Only'}
            </span>
            <span className="badge badge-success">IndexedDB Local DB</span>
          </div>
        </div>

        <button type="submit" className="btn btn-primary" style={{ width: '100%', minHeight: 48 }} disabled={busy}>
          {busy ? 'Initializing Agency...' : 'Launch Piyush AI Agency'}
          <ArrowRight size={18} />
        </button>
      </form>
    </div>
  );
};
