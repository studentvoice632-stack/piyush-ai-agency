import React, { useState } from 'react';
import { Check, ShieldAlert, XCircle, RotateCcw } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';

export const ApprovalsPage: React.FC = () => {
  const { approvals, projects, agents, decideApproval, navigate } = useAgency();
  const [notes, setNotes] = useState<Record<string, string>>({});

  const pending = approvals.filter((a) => a.status === 'pending');
  const history = approvals.filter((a) => a.status !== 'pending');

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Owner Approval Center</h1>
          <p className="page-subtitle">Final decision authority belongs exclusively to Piyush. Rejecting or requesting revision automatically files a complaint & feedback loop.</p>
        </div>
      </div>

      <section className="stack gap-3">
        <h3>Pending Your Decision ({pending.length})</h3>
        {pending.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon"><ShieldAlert size={22} /></div>
            <h3>Nothing waiting for approval</h3>
            <p style={{ fontSize: '0.82rem' }}>Scripts, final renders, covers, and publishing kits appear here before moving forward.</p>
          </div>
        ) : (
          pending.map((item) => {
            const proj = projects.find((p) => p.id === item.projectId);
            const ag = agents.find((a) => a.id === item.requestedBy);
            return (
              <div key={item.id} className="card stack gap-3">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="badge badge-warning">{item.type.replace('_', ' ')}</span>
                    {proj && (
                      <button
                        className="mono badge badge-accent"
                        onClick={() => navigate({ name: 'project_detail', projectId: proj.id })}
                      >
                        {proj.code}
                      </button>
                    )}
                    <span className="badge badge-neutral">From: {ag?.name ?? item.requestedBy}</span>
                  </div>
                </div>
                <div>
                  <h3>{item.title}</h3>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: 4 }}>{item.summary}</p>
                </div>
                <input
                  className="input"
                  placeholder="Optional owner feedback or revision instructions..."
                  value={notes[item.id] ?? ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                />
                <div className="row-wrap">
                  <button
                    className="btn btn-success btn-sm"
                    onClick={() => decideApproval(item.id, 'approved', notes[item.id] ?? '')}
                  >
                    <Check size={14} /> Approve
                  </button>
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => decideApproval(item.id, 'revision_requested', notes[item.id] ?? '')}
                  >
                    <RotateCcw size={14} /> Request Revision
                  </button>
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => decideApproval(item.id, 'rejected', notes[item.id] ?? '')}
                  >
                    <XCircle size={14} /> Reject
                  </button>
                </div>
              </div>
            );
          })
        )}
      </section>

      {history.length > 0 && (
        <section className="card stack gap-2">
          <h3>Decision History ({history.length})</h3>
          {history.map((item) => (
            <div key={item.id} className="list-item">
              <div>
                <strong style={{ fontSize: '0.85rem' }}>{item.title}</strong>
                {item.ownerNote && <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Note: {item.ownerNote}</p>}
              </div>
              <span className={`badge ${item.status === 'approved' ? 'badge-success' : 'badge-danger'}`}>
                {item.status.replace('_', ' ')}
              </span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
};
