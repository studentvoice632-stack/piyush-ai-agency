import React from 'react';
import { MessageSquare, ShieldAlert, CheckSquare, Wrench, ArrowRight } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { AgentIcon } from '../components/Icons';

export const AgentProfilePage: React.FC = () => {
  const { route, agents, tasks, complaints, messages, navigate, updateAgentConfig } = useAgency();
  const agent = agents.find((a) => a.id === route.agentId) ?? agents[0];
  const agentTasks = tasks.filter((t) => t.assignedAgentId === agent.id);
  const agentComplaints = complaints.filter((c) => c.responsibleAgentId === agent.id);
  const msgCount = messages.filter((m) => m.agentId === agent.id).length;

  return (
    <div className="stack gap-4 fade-in">
      <div className="card stack gap-4">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 14 }}>
          <div className="row gap-3">
            <div className="agent-avatar lg">
              <AgentIcon icon={agent.icon} size={28} color={agent.accentHex} />
            </div>
            <div>
              <div className="row-wrap" style={{ gap: 8 }}>
                <h1 style={{ fontSize: '1.35rem' }}>{agent.name}</h1>
                <span className="mono badge badge-accent">{agent.code}</span>
                <span className={`badge ${agent.enabled ? 'badge-success' : 'badge-danger'}`}>
                  {agent.enabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                {agent.role} · {agent.department} Department
              </p>
            </div>
          </div>

          <div className="row-wrap">
            <button
              className="btn btn-primary"
              onClick={() => navigate({ name: 'agent_chat', agentId: agent.id })}
            >
              <MessageSquare size={16} />
              Open Chat & Voice
            </button>
            <button
              className="btn btn-secondary"
              onClick={() => updateAgentConfig(agent.id, { enabled: !agent.enabled })}
            >
              {agent.enabled ? 'Disable Agent' : 'Enable Agent'}
            </button>
          </div>
        </div>

        <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>{agent.description}</p>

        <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
          <div className="kpi-card">
            <span className="kpi-label">Quality Score</span>
            <span className="kpi-value" style={{ color: 'var(--success)' }}>{agent.performanceScore}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Completed</span>
            <span className="kpi-value">{agent.completedTasks}</span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Complaints</span>
            <span className="kpi-value" style={{ color: agentComplaints.length > 0 ? 'var(--warning)' : 'var(--text-primary)' }}>
              {agentComplaints.length}
            </span>
          </div>
          <div className="kpi-card">
            <span className="kpi-label">Memory Msgs</span>
            <span className="kpi-value">{msgCount}</span>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card stack gap-3">
          <h3 className="row gap-2">
            <CheckSquare size={16} color="var(--accent)" /> Responsibilities
          </h3>
          <ul style={{ paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 7, fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
            {agent.responsibilities.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>

        <div className="card stack gap-3">
          <h3 className="row gap-2">
            <Wrench size={16} color="var(--info)" /> Allowed Tools & Handoffs
          </h3>
          <div>
            <span className="field-label" style={{ display: 'block', marginBottom: 6 }}>Authorized Tools</span>
            <div className="row-wrap">
              {agent.allowedTools.map((tool) => (
                <span key={tool} className="mono badge badge-neutral">{tool}</span>
              ))}
            </div>
          </div>
          <div>
            <span className="field-label" style={{ display: 'block', marginBottom: 6 }}>Can Hand Off Tasks To</span>
            <div className="row-wrap">
              {agent.handoffTargets.map((targetId) => (
                <button
                  key={targetId}
                  className="badge badge-accent"
                  onClick={() => navigate({ name: 'agent_profile', agentId: targetId })}
                >
                  {targetId.toUpperCase()} <ArrowRight size={10} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="card stack gap-2">
        <h3>System Instructions (Role Prompt)</h3>
        <pre
          className="mono"
          style={{
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 12,
            padding: 14,
            fontSize: '0.78rem',
            whiteSpace: 'pre-wrap',
            color: 'var(--text-secondary)',
          }}
        >
          {agent.systemPrompt}
        </pre>
      </div>

      <div className="card stack gap-3">
        <h3>Assigned Tasks ({agentTasks.length})</h3>
        {agentTasks.length === 0 ? (
          <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>No tasks assigned to {agent.name} yet.</p>
        ) : (
          agentTasks.map((t) => (
            <div key={t.id} className="list-item">
              <div>
                <div className="row-wrap" style={{ gap: 6 }}>
                  <span className="mono badge badge-neutral">{t.id}</span>
                  <strong style={{ fontSize: '0.85rem' }}>{t.title}</strong>
                </div>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 3 }}>{t.description}</p>
              </div>
              <span className={`badge ${t.status === 'Completed' ? 'badge-success' : t.status === 'Blocked' ? 'badge-danger' : 'badge-warning'}`}>
                {t.status}
              </span>
            </div>
          ))
        )}
      </div>

      {agentComplaints.length > 0 && (
        <div className="card stack gap-3">
          <h3 className="row gap-2">
            <ShieldAlert size={16} color="var(--danger)" /> Error & Complaint History ({agentComplaints.length})
          </h3>
          {agentComplaints.map((c) => (
            <div key={c.id} className="list-item">
              <div>
                <strong style={{ fontSize: '0.84rem' }}>{c.id} · {c.title}</strong>
                <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 2 }}>{c.issueDetails}</p>
              </div>
              <span className={`badge ${c.status === 'resolved' ? 'badge-success' : 'badge-danger'}`}>{c.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
