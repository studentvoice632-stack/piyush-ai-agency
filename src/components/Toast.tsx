import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';

export const ToastStack: React.FC = () => {
  const { toasts, dismissToast } = useAgency();
  if (toasts.length === 0) return null;

  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon =
          t.kind === 'success' ? CheckCircle2 : t.kind === 'error' ? AlertCircle : t.kind === 'warning' ? AlertTriangle : Info;
        const color =
          t.kind === 'success' ? 'var(--success)' : t.kind === 'error' ? 'var(--danger)' : t.kind === 'warning' ? 'var(--warning)' : 'var(--info)';
        return (
          <div key={t.id} className={`toast ${t.kind}`}>
            <Icon size={17} color={color} style={{ flexShrink: 0 }} />
            <span style={{ flex: 1 }}>{t.text}</span>
            <button onClick={() => dismissToast(t.id)} aria-label="Dismiss notification" style={{ color: 'var(--text-muted)' }}>
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
};
