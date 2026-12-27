import React, { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Download,
  FlaskConical,
  KeyRound,
  Smartphone,
  Trash2,
  Upload,
  Volume2,
  Wrench,
} from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { testProviderConnection } from '../services/aiProvider';
import { triggerDownload } from '../services/mediaExport';
import { getBestNaturalVoices, speakText } from '../services/voice';
import type { AgencySnapshot } from '../services/db';
import type { AIProviderId, OperatingMode } from '../types/agency';

type SettingsTab = 'general' | 'providers' | 'agents' | 'backup' | 'android';

export const OwnerSettingsPage: React.FC = () => {
  const {
    settings,
    agents,
    updateSettings,
    updateAgentConfig,
    exportData,
    importData,
    loadDemoSample,
    factoryReset,
    toast,
  } = useAgency();

  const [tab, setTab] = useState<SettingsTab>('general');
  const [testingId, setTestingId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<Record<string, { ok: boolean; message: string }>>({});
  const [includeMediaInBackup, setIncludeMediaInBackup] = useState(true);

  const patchProvider = (id: AIProviderId, patch: Partial<(typeof settings.providers)[number]>) => {
    const next = settings.providers.map((p) => (p.id === id ? { ...p, ...patch } : p));
    updateSettings({ providers: next });
  };

  const handleTest = async (id: AIProviderId) => {
    const p = settings.providers.find((x) => x.id === id);
    if (!p) return;
    setTestingId(id);
    const res = await testProviderConnection(p);
    setTestResult((prev) => ({ ...prev, [id]: res }));
    if (res.ok && res.detectedModel && res.detectedModel !== p.model) {
      patchProvider(id, { model: res.detectedModel, enabled: true });
    }
    setTestingId(null);
    toast(res.ok ? res.message : res.message.slice(0, 140), res.ok ? 'success' : 'error');
  };

  const handleBackupExport = async () => {
    const snap = await exportData(includeMediaInBackup);
    const filename = `piyush-ai-agency-backup-${new Date().toISOString().slice(0, 10)}.json`;
    triggerDownload(filename, JSON.stringify(snap, null, 2), 'application/json');
    toast('Backup JSON downloaded (API keys stripped for security).', 'success');
  };

  const handleBackupRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const txt = await file.text();
      const parsed = JSON.parse(txt) as AgencySnapshot;
      if (!parsed.version || !Array.isArray(parsed.agents)) {
        throw new Error('Invalid backup format.');
      }
      await importData(parsed);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Restore failed.', 'error');
    }
  };

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Owner Control Center</h1>
          <p className="page-subtitle">Exclusive authority for {settings.ownerName}. Configure modes, free AI providers, agents, backups, and Android PWA setup.</p>
        </div>
      </div>

      <div className="tabs" style={{ marginBottom: 0 }}>
        {[
          { k: 'general', label: 'Agency & Mode' },
          { k: 'providers', label: 'AI Providers' },
          { k: 'agents', label: 'Agent Config' },
          { k: 'backup', label: 'Backup & Data' },
          { k: 'android', label: 'Android PWA' },
        ].map((t) => (
          <button key={t.k} className={`tab-btn ${tab === t.k ? 'active' : ''}`} onClick={() => setTab(t.k as SettingsTab)}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'general' && (
        <div className="stack gap-4">
          <div className="card stack gap-3">
            <h3>Operating Mode</h3>
            <div className="grid-3">
              {[
                { id: 'demo' as OperatingMode, title: 'Demo Mode', desc: 'Simulated per-agent responses (clearly labeled)', icon: FlaskConical, color: 'var(--warning)' },
                { id: 'manual' as OperatingMode, title: 'Manual Mode', desc: 'Zero API calls — pure templates & local workflow', icon: Wrench, color: 'var(--info)' },
                { id: 'real_ai' as OperatingMode, title: 'Real AI Mode', desc: 'Uses your configured free AI provider', icon: Cpu, color: 'var(--success)' },
              ].map((m) => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    className={`mode-option ${settings.operatingMode === m.id ? 'selected' : ''}`}
                    onClick={() => {
                      updateSettings({ operatingMode: m.id });
                      toast(`Switched to ${m.title}.`, 'success');
                    }}
                  >
                    <Icon size={18} color={m.color} style={{ flexShrink: 0 }} />
                    <div>
                      <strong style={{ fontSize: '0.86rem', display: 'block' }}>{m.title}</strong>
                      <span style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>{m.desc}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="card stack gap-3">
            <h3>Owner & Agency Profile</h3>
            <div className="grid-2">
              <div className="field">
                <label className="field-label">Agency Name</label>
                <input className="input" value={settings.agencyName} onChange={(e) => updateSettings({ agencyName: e.target.value })} />
              </div>
              <div className="field">
                <label className="field-label">Founder / Owner Name</label>
                <input className="input" value={settings.ownerName} onChange={(e) => updateSettings({ ownerName: e.target.value })} />
              </div>
              <div className="field">
                <label className="field-label">Instagram Handle (optional)</label>
                <input className="input" placeholder="@yourhandle" value={settings.ownerInstagramHandle} onChange={(e) => updateSettings({ ownerInstagramHandle: e.target.value })} />
              </div>
              <div className="field">
                <label className="field-label">Default Niche</label>
                <input className="input" value={settings.defaultNiche} onChange={(e) => updateSettings({ defaultNiche: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="card stack gap-3">
            <h3>Workflow & Voice Preferences</h3>
            <div className="grid-2">
              <div className="field">
                <label className="field-label">Max Task Retries (Loop Guard)</label>
                <input
                  className="input mono"
                  type="number"
                  min={1}
                  max={10}
                  value={settings.maxTaskRetries}
                  onChange={(e) => updateSettings({ maxTaskRetries: Math.max(1, Number(e.target.value) || 3) })}
                />
              </div>
              <div className="field">
                <label className="field-label">Voice Playback Speed ({settings.voiceRate.toFixed(1)}x)</label>
                <input
                  type="range"
                  min={0.8}
                  max={1.3}
                  step={0.05}
                  value={settings.voiceRate}
                  onChange={(e) => updateSettings({ voiceRate: Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="field">
              <label className="field-label">Preferred Natural Human Voice (Best Hindi / Indian English auto-ranked)</label>
              <div className="row gap-2" style={{ flexWrap: 'wrap' }}>
                <select
                  className="select"
                  style={{ flex: 1, minWidth: 200 }}
                  value={settings.voiceName}
                  onChange={(e) => updateSettings({ voiceName: e.target.value })}
                >
                  <option value="">Auto (Best Natural Voice on Device)</option>
                  {getBestNaturalVoices(15).map((v) => (
                    <option key={`${v.name}-${v.lang}`} value={v.name}>
                      {v.name} ({v.lang})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const ok = speakText('Namaste Boss Piyush! Main aapki AI Agency se bol raha hoon. Sab team kaam karne ke liye ready hai.', {
                      rate: settings.voiceRate,
                      voiceName: settings.voiceName,
                    });
                    if (!ok) toast('Speech synthesis unavailable in this browser.', 'warning');
                  }}
                >
                  <Volume2 size={14} /> Test Voice
                </button>
              </div>
              <span className="field-hint">
                Android Tip: Phone Settings → Accessibility → Text-to-speech → Google Speech Services se HD Hindi/English voice download karne par awaaz bilkul natural human jaisi lagti hai!
              </span>
            </div>

            <label className="row gap-2" style={{ fontSize: '0.84rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={settings.autoHandoffEnabled} onChange={(e) => updateSettings({ autoHandoffEnabled: e.target.checked })} />
              Enable automatic agent-to-agent handoff when tasks complete
            </label>
            <label className="row gap-2" style={{ fontSize: '0.84rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={settings.voiceAutoSpeak} onChange={(e) => updateSettings({ voiceAutoSpeak: e.target.checked })} />
              Auto-speak agent replies when supported by browser
            </label>
            <label className="row gap-2" style={{ fontSize: '0.84rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={settings.requireOwnerApprovalForScript} onChange={(e) => updateSettings({ requireOwnerApprovalForScript: e.target.checked })} />
              Require owner approval after Script QA passes
            </label>
          </div>
        </div>
      )}

      {tab === 'providers' && (
        <div className="stack gap-3">
          <div className="card-compact row gap-2" style={{ background: 'var(--info-soft)', color: '#bae6fd', fontSize: '0.78rem' }}>
            <KeyRound size={16} style={{ flexShrink: 0 }} />
            <span>
              Security Note: No API keys are hardcoded in this app. Any key you paste is saved ONLY inside your own browser’s IndexedDB and stripped from backup exports. Free tiers have strict rate limits.
            </span>
          </div>

          {settings.providers.map((p) => {
            const active = settings.activeProviderId === p.id;
            const res = testResult[p.id];
            return (
              <div key={p.id} className="card stack gap-3" style={{ borderColor: active ? 'var(--accent-border)' : 'var(--border-subtle)' }}>
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <strong>{p.label}</strong>
                    <p style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>{p.notes}</p>
                  </div>
                  <div className="row gap-2">
                    <button
                      className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                      onClick={() => updateSettings({ activeProviderId: p.id, operatingMode: 'real_ai' })}
                    >
                      {active ? 'Active' : 'Use Provider'}
                    </button>
                    <label className="row gap-2" style={{ fontSize: '0.76rem', cursor: 'pointer' }}>
                      <input type="checkbox" checked={p.enabled} onChange={(e) => patchProvider(p.id, { enabled: e.target.checked })} />
                      Enabled
                    </label>
                  </div>
                </div>

                <div className="grid-2">
                  <div className="field">
                    <label className="field-label">Base URL</label>
                    <input className="input mono" style={{ fontSize: '0.78rem' }} value={p.baseUrl} onChange={(e) => patchProvider(p.id, { baseUrl: e.target.value })} />
                  </div>
                  <div className="field">
                    <label className="field-label">Model Name</label>
                    <input className="input mono" style={{ fontSize: '0.78rem' }} value={p.model} onChange={(e) => patchProvider(p.id, { model: e.target.value })} />
                  </div>
                </div>

                {p.id !== 'ollama' && (
                  <div className="field">
                    <label className="field-label">API Key (Stored Locally Only)</label>
                    <input
                      className="input mono"
                      type="password"
                      placeholder="Paste your personal free-tier API key..."
                      value={p.apiKey}
                      onChange={(e) => patchProvider(p.id, { apiKey: e.target.value })}
                    />
                  </div>
                )}

                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => handleTest(p.id)} disabled={testingId === p.id}>
                    <CheckCircle2 size={14} /> {testingId === p.id ? 'Testing...' : 'Test Connection'}
                  </button>
                  {res && (
                    <span className={`badge ${res.ok ? 'badge-success' : 'badge-danger'}`} style={{ whiteSpace: 'normal' }}>
                      {res.message.slice(0, 120)}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'agents' && (
        <div className="stack gap-3">
          {agents.map((a) => (
            <div key={a.id} className="card stack gap-2">
              <div className="row-between">
                <div>
                  <strong>{a.code} · {a.name}</strong>
                  <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginLeft: 8 }}>{a.role}</span>
                </div>
                <label className="row gap-2" style={{ fontSize: '0.78rem', cursor: 'pointer' }}>
                  <input type="checkbox" checked={a.enabled} onChange={(e) => updateAgentConfig(a.id, { enabled: e.target.checked })} />
                  Enabled
                </label>
              </div>
              <textarea
                className="textarea"
                style={{ minHeight: 74, fontSize: '0.78rem' }}
                value={a.systemPrompt}
                onChange={(e) => updateAgentConfig(a.id, { systemPrompt: e.target.value })}
              />
            </div>
          ))}
        </div>
      )}

      {tab === 'backup' && (
        <div className="stack gap-4">
          <div className="card stack gap-3">
            <h3>Backup & Restore Projects (Zero Cloud Required)</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              All projects, chats, tasks, complaints, scripts, growth logs, and local recordings live in IndexedDB on your device. Export a JSON backup regularly to keep your agency safe.
            </p>
            <label className="row gap-2" style={{ fontSize: '0.82rem', cursor: 'pointer' }}>
              <input type="checkbox" checked={includeMediaInBackup} onChange={(e) => setIncludeMediaInBackup(e.target.checked)} />
              Include small media & voice recordings inside backup (files ≤ 12 MB each)
            </label>
            <div className="row-wrap">
              <button className="btn btn-primary btn-sm" onClick={handleBackupExport}>
                <Download size={14} /> Export Full Backup JSON
              </button>
              <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                <Upload size={14} /> Restore from Backup JSON
                <input type="file" accept="application/json" hidden onChange={handleBackupRestore} />
              </label>
            </div>
          </div>

          <div className="card stack gap-3">
            <h3>Demo Sample & Reset</h3>
            <div className="row-wrap">
              <button className="btn btn-secondary btn-sm" onClick={loadDemoSample}>
                Load Demo Sample (REEL-001)
              </button>
              <button
                className="btn btn-danger btn-sm"
                onClick={() => {
                  if (window.confirm('Delete ALL local PIYUSH AI AGENCY data, chats, recordings, and projects?')) {
                    factoryReset();
                  }
                }}
              >
                <Trash2 size={14} /> Factory Reset Local Data
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'android' && (
        <div className="card stack gap-3">
          <h3 className="row gap-2"><Smartphone size={18} color="var(--accent)" /> Install as an Android App (PWA)</h3>
          <ol style={{ paddingLeft: 20, display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.86rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>
            <li>Deploy the built <code>dist/</code> folder for free on GitHub Pages, Cloudflare Pages, Netlify, or Vercel (all give HTTPS, required for microphone & PWA install on Android).</li>
            <li>Open the HTTPS URL in <strong>Chrome for Android</strong>.</li>
            <li>Tap the <strong>⋮ (three dots)</strong> menu in Chrome.</li>
            <li>Tap <strong>“Install app”</strong> or <strong>“Add to Home screen”</strong>.</li>
            <li>Launch <strong>Piyush AI</strong> from your Android home screen in full-screen standalone mode!</li>
          </ol>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Voice Tip: Microphone recording and Web Speech dictation work best in Chrome over HTTPS (or localhost).
          </p>
        </div>
      )}
    </div>
  );
};
