import React from 'react';
import { Cpu, FlaskConical, Wrench, Settings } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { getActiveProvider } from '../services/aiProvider';

export const ModeBanner: React.FC = () => {
  const { settings, navigate } = useAgency();
  const mode = settings.operatingMode;
  const activeProvider = getActiveProvider(settings);

  const cfg =
    mode === 'real_ai'
      ? {
          icon: <Cpu size={15} />,
          title: activeProvider ? `REAL AI MODE · ${activeProvider.label}` : 'REAL AI MODE · Provider Not Configured',
          desc: activeProvider ? `Model: ${activeProvider.model} (browser-stored key)` : 'Add a free API key or Ollama URL in Settings.',
        }
      : mode === 'manual'
        ? {
            icon: <Wrench size={15} />,
            title: 'MANUAL MODE · Zero API Calls',
            desc: 'Structured templates, uploads, voice recording & full pipeline control.',
          }
        : {
            icon: <FlaskConical size={15} />,
            title: 'DEMO MODE · Simulated Agency Responses',
            desc: 'Sample workflow data. Switch to Manual or Real AI anytime in Settings.',
          };

  return (
    <div className={`mode-banner ${mode}`}>
      <div className="row gap-2" style={{ minWidth: 0, flex: 1 }}>
        <span style={{ flexShrink: 0, display: 'flex' }}>{cfg.icon}</span>
        <div style={{ minWidth: 0 }}>
          <strong style={{ fontSize: '0.76rem', display: 'block' }}>{cfg.title}</strong>
          <span style={{ fontSize: '0.71rem', opacity: 0.85 }}>{cfg.desc}</span>
        </div>
      </div>
      <button
        className="btn btn-sm btn-ghost"
        style={{ color: 'inherit', padding: '0 8px', minHeight: 30 }}
        onClick={() => navigate({ name: 'settings' })}
        aria-label="Change operating mode"
      >
        <Settings size={14} />
        <span style={{ fontSize: '0.72rem' }}>Mode</span>
      </button>
    </div>
  );
};
