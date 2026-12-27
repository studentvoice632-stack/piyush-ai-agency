import React, { useState } from 'react';
import { FolderKanban, Plus, Trash2 } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { getProjectCompletionPct } from '../services/workflowEngine';

export const ProjectsPage: React.FC = () => {
  const { projects, navigate, deleteProject } = useAgency();
  const [filter, setFilter] = useState<'all' | 'active' | 'awaiting_approval' | 'completed'>('all');

  const filtered = projects.filter((p) => (filter === 'all' ? true : p.status === filter));

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Reel Projects</h1>
          <p className="page-subtitle">Isolated workspaces keeping scripts, media, voice clips, audits, and publishing kits organized per Reel.</p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate({ name: 'inbox' })}>
          <Plus size={16} /> New Reel
        </button>
      </div>

      <div className="tabs" style={{ marginBottom: 0 }}>
        {[
          { k: 'all', label: `All (${projects.length})` },
          { k: 'active', label: 'Active' },
          { k: 'awaiting_approval', label: 'Awaiting Approval' },
          { k: 'completed', label: 'Completed' },
        ].map((t) => (
          <button key={t.k} className={`tab-btn ${filter === t.k ? 'active' : ''}`} onClick={() => setFilter(t.k as typeof filter)}>
            {t.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><FolderKanban size={22} /></div>
          <h3>No projects in this view</h3>
          <p style={{ fontSize: '0.82rem' }}>Submit a Reel link, screenshot, or idea in the Reel Inbox to launch a production pipeline.</p>
          <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'inbox' })}>
            Open Reel Inbox
          </button>
        </div>
      ) : (
        <div className="grid-2">
          {filtered.map((p) => {
            const pct = getProjectCompletionPct(p);
            const missingAssets = p.scenes.filter((s) => !s.mediaAssetId).length;
            const missingVoices = p.scenes.filter((s) => s.piyushVoiceRequired && !s.voiceAssetId).length;
            return (
              <div key={p.id} className="card card-interactive stack gap-3">
                <div className="row-between">
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="mono badge badge-accent">{p.code}</span>
                    {p.isDemoData && <span className="badge badge-warning">DEMO</span>}
                    <span className={`badge ${p.status === 'completed' ? 'badge-success' : p.status === 'awaiting_approval' ? 'badge-warning' : 'badge-info'}`}>
                      {p.status.replace('_', ' ')}
                    </span>
                  </div>
                  <button
                    className="btn-icon"
                    style={{ width: 32, height: 32 }}
                    aria-label={`Delete ${p.code}`}
                    onClick={() => {
                      if (window.confirm(`Delete project ${p.code} (${p.title})?`)) deleteProject(p.id);
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <div>
                  <h3 style={{ fontSize: '1rem' }}>{p.title}</h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 3 }}>{p.goal}</p>
                </div>

                <div className="row-wrap" style={{ fontSize: '0.72rem' }}>
                  <span className="badge badge-neutral">{p.scenes.length} scene(s)</span>
                  <span className="badge badge-neutral">{p.scriptVersions.length} script(s)</span>
                  {missingAssets > 0 && <span className="badge badge-warning">{missingAssets} missing visual</span>}
                  {missingVoices > 0 && <span className="badge badge-warning">{missingVoices} voice pending</span>}
                  {p.finalVideoRendered && <span className="badge badge-success">Rendered</span>}
                </div>

                <div className="stack" style={{ gap: 5 }}>
                  <div className="row-between" style={{ fontSize: '0.73rem', color: 'var(--text-secondary)' }}>
                    <span>Pipeline progress</span>
                    <span className="mono">{pct}%</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>

                <div className="row gap-2">
                  <button
                    className="btn btn-primary btn-sm"
                    style={{ flex: 1 }}
                    onClick={() => navigate({ name: 'project_detail', projectId: p.id })}
                  >
                    Open Workspace
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => navigate({ name: 'editor', projectId: p.id })}
                  >
                    Editor
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
