import React, { useState } from 'react';
import { AlertTriangle, Plus, X } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import type { AgentId, ComplaintItem } from '../types/agency';

export const ComplaintsPage: React.FC = () => {
  const { complaints, agents, projects, createComplaint, updateComplaintStatus } = useAgency();
  const [showModal, setShowModal] = useState(false);

  const [title, setTitle] = useState('');
  const [responsibleAgentId, setResponsibleAgentId] = useState<AgentId>('strategist');
  const [projectId, setProjectId] = useState<string>(projects[0]?.id ?? '');
  const [severity, setSeverity] = useState<ComplaintItem['severity']>('medium');
  const [issueDetails, setIssueDetails] = useState('');
  const [correctionAction, setCorrectionAction] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !issueDetails.trim()) return;
    await createComplaint({
      projectId: projectId || null,
      responsibleAgentId,
      reportedBy: 'owner',
      severity,
      title: title.trim(),
      issueDetails: issueDetails.trim(),
      correctionAction: correctionAction.trim() || undefined,
    });
    setTitle('');
    setIssueDetails('');
    setCorrectionAction('');
    setShowModal(false);
  };

  const leaderboard = [...agents].sort((a, b) => a.performanceScore - b.performanceScore);

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Complaint & Accountability Center</h1>
          <p className="page-subtitle">Track errors, assign corrections, recheck revised work, and monitor agent quality scores.</p>
        </div>
        <button className="btn btn-danger" onClick={() => setShowModal(true)}>
          <Plus size={16} /> File Complaint
        </button>
      </div>

      {/* Complaint Log */}
      <section className="stack gap-3">
        {complaints.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><AlertTriangle size={22} /></div>
            <h3>Zero complaints filed</h3>
            <p style={{ fontSize: '0.82rem' }}>Whenever an agent makes an error or misses a QA gate, it appears here.</p>
          </div>
        ) : (
          complaints.map((c) => {
            const resp = agents.find((a) => a.id === c.responsibleAgentId);
            return (
              <div key={c.id} className="card stack gap-3">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="mono badge badge-neutral">{c.id}</span>
                    <span className={`badge ${c.severity === 'critical' || c.severity === 'high' ? 'badge-danger' : 'badge-warning'}`}>
                      {c.severity}
                    </span>
                    <span className="badge badge-info">Agent: {resp?.name ?? c.responsibleAgentId}</span>
                  </div>
                  <span className={`badge ${c.status === 'resolved' ? 'badge-success' : c.status === 'open' ? 'badge-danger' : 'badge-warning'}`}>
                    {c.status.replace('_', ' ')}
                  </span>
                </div>

                <div>
                  <h3>{c.title}</h3>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 4 }}>{c.issueDetails}</p>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    <strong>Correction Plan:</strong> {c.correctionAction}
                  </p>
                </div>

                <div className="row-wrap">
                  {c.status === 'open' && (
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => updateComplaintStatus(c.id, 'correction_assigned', 'Assigned corrective task to responsible agent.')}
                    >
                      Assign Correction Task
                    </button>
                  )}
                  {c.status === 'correction_assigned' && (
                    <button className="btn btn-secondary btn-sm" onClick={() => updateComplaintStatus(c.id, 'rechecking')}>
                      Mark Rechecking
                    </button>
                  )}
                  {c.status !== 'resolved' && (
                    <button className="btn btn-success btn-sm" onClick={() => updateComplaintStatus(c.id, 'resolved', 'Verified fixed.')}>
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Performance Scoreboard */}
      <section className="card stack gap-3">
        <h3>Agent Performance & Quality Scores</h3>
        <div>
          {leaderboard.map((a) => (
            <div key={a.id} className="list-item">
              <div style={{ minWidth: 0, flex: 1 }}>
                <div className="row-wrap" style={{ gap: 6 }}>
                  <strong style={{ fontSize: '0.86rem' }}>{a.name}</strong>
                  <span className="mono badge badge-neutral" style={{ fontSize: '0.64rem' }}>{a.code}</span>
                </div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  Completed: {a.completedTasks} · Complaints: {a.errorCount}
                </div>
              </div>
              <div className="row gap-2">
                <div className="progress-track" style={{ width: 80 }}>
                  <div
                    className="progress-fill"
                    style={{
                      width: `${a.performanceScore}%`,
                      background: a.performanceScore >= 90 ? 'var(--success)' : a.performanceScore >= 75 ? 'var(--warning)' : 'var(--danger)',
                    }}
                  />
                </div>
                <span className="mono" style={{ fontSize: '0.82rem', fontWeight: 700, minWidth: 34, textAlign: 'right' }}>
                  {a.performanceScore}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      {showModal && (
        <div className="modal-backdrop" onClick={() => setShowModal(false)}>
          <form className="modal-sheet stack gap-3" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
            <div className="row-between">
              <h3>File Accountability Complaint</h3>
              <button type="button" className="btn-icon" onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <div className="field">
              <label className="field-label">Issue Title *</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
            </div>
            <div className="grid-2">
              <div className="field">
                <label className="field-label">Responsible Agent</label>
                <select className="select" value={responsibleAgentId} onChange={(e) => setResponsibleAgentId(e.target.value as AgentId)}>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label">Severity</label>
                <select className="select" value={severity} onChange={(e) => setSeverity(e.target.value as ComplaintItem['severity'])}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label className="field-label">Related Project</label>
              <select className="select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                <option value="">General</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label className="field-label">Exact Issue Details *</label>
              <textarea className="textarea" value={issueDetails} onChange={(e) => setIssueDetails(e.target.value)} required />
            </div>
            <div className="field">
              <label className="field-label">Required Correction</label>
              <input className="input" value={correctionAction} onChange={(e) => setCorrectionAction(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-danger">Record Complaint & Notify Manager</button>
          </form>
        </div>
      )}
    </div>
  );
};
