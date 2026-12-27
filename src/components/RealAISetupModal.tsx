import React, { useState } from 'react';
import { CheckCircle2, Cpu, ExternalLink, X } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { testProviderConnection } from '../services/aiProvider';
import type { AIProviderId } from '../types/agency';

interface RealAISetupModalProps {
  onClose: () => void;
}

export const RealAISetupModal: React.FC<RealAISetupModalProps> = ({ onClose }) => {
  const { settings, updateSettings, toast } = useAgency();
  const [providerId, setProviderId] = useState<AIProviderId>('gemini');
  const existing = settings.providers.find((p) => p.id === providerId)!;
  const [apiKey, setApiKey] = useState(existing?.apiKey ?? '');
  const [testing, setTesting] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const switchProvider = (id: AIProviderId) => {
    setProviderId(id);
    const p = settings.providers.find((x) => x.id === id);
    setApiKey(p?.apiKey ?? '');
    setStatusMsg(null);
  };

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = settings.providers.find((p) => p.id === providerId);
    if (!target) return;
    if (!apiKey.trim()) {
      setStatusMsg({ ok: false, text: 'Pehle apni free API key paste kijiye.' });
      return;
    }

    setTesting(true);
    setStatusMsg(null);
    const updatedProvider = { ...target, apiKey: apiKey.trim(), enabled: true };
    const result = await testProviderConnection(updatedProvider);
    setTesting(false);

    if (!result.ok) {
      setStatusMsg({ ok: false, text: result.message });
      return;
    }

    const finalProvider = result.detectedModel
      ? { ...updatedProvider, model: result.detectedModel }
      : updatedProvider;
    const nextProviders = settings.providers.map((p) =>
      p.id === providerId ? finalProvider : p
    );
    await updateSettings({
      providers: nextProviders,
      activeProviderId: providerId,
      operatingMode: 'real_ai',
    });
    toast(
      result.detectedModel
        ? `REAL AI active with "${result.detectedModel}"! Saare 13 agents ab live AI par hain.`
        : 'REAL AI MODE activated! Saare 13 agents ab asli AI se baat karenge.',
      'success'
    );
    onClose();
  };

  const keyUrl =
    providerId === 'gemini'
      ? 'https://aistudio.google.com/apikey'
      : 'https://console.groq.com/keys';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <form className="modal-sheet stack gap-4" onClick={(e) => e.stopPropagation()} onSubmit={handleActivate}>
        <div className="row-between">
          <div className="row gap-2">
            <Cpu size={20} color="var(--success)" />
            <h3>Connect REAL Free AI (30 Seconds)</h3>
          </div>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          Real dimaag (bilkul genuine Hindi/Hinglish/English answers) ke liye ek <strong>₹0 free personal API key</strong> lagti hai. Key sirf aapke phone ke browser mein save hoti hai — kabhi GitHub ya kisi server par nahi jati.
        </p>

        <div className="grid-2">
          <button
            type="button"
            className={`mode-option ${providerId === 'gemini' ? 'selected' : ''}`}
            onClick={() => switchProvider('gemini')}
          >
            <div>
              <strong style={{ fontSize: '0.86rem', display: 'block' }}>Google Gemini (Free)</strong>
              <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Recommended · Hindi/Hinglish best</span>
            </div>
          </button>
          <button
            type="button"
            className={`mode-option ${providerId === 'groq' ? 'selected' : ''}`}
            onClick={() => switchProvider('groq')}
          >
            <div>
              <strong style={{ fontSize: '0.86rem', display: 'block' }}>Groq (Free)</strong>
              <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>Super fast Llama 3.3 70B</span>
            </div>
          </button>
        </div>

        <div className="card-compact stack gap-2" style={{ background: 'var(--bg-elevated)' }}>
          <strong style={{ fontSize: '0.8rem' }}>Bas 2 Click:</strong>
          <a
            href={keyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
            style={{ width: '100%' }}
          >
            1. Open {providerId === 'gemini' ? 'Google AI Studio' : 'Groq Console'} (Free Key Lo)
            <ExternalLink size={14} />
          </a>
          <div className="field" style={{ marginTop: 4 }}>
            <label className="field-label">2. Key Yahan Paste Karein:</label>
            <input
              className="input mono"
              type="password"
              placeholder={providerId === 'gemini' ? 'AIza...' : 'gsk_...'}
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              required
            />
          </div>
        </div>

        {statusMsg && (
          <div
            className="badge"
            style={{
              width: '100%',
              whiteSpace: 'normal',
              padding: '8px 10px',
              borderRadius: 10,
              background: statusMsg.ok ? 'var(--success-soft)' : 'var(--danger-soft)',
              color: statusMsg.ok ? '#86efac' : '#fca5a5',
            }}
          >
            {statusMsg.text}
          </div>
        )}

        <button type="submit" className="btn btn-primary" style={{ minHeight: 46 }} disabled={testing}>
          <CheckCircle2 size={17} />
          {testing ? 'Checking key with live AI...' : '3. Test & Activate REAL AI Mode'}
        </button>
      </form>
    </div>
  );
};
