import React, { useMemo, useState } from 'react';
import { MessageSquare, Search, UserCheck, Users } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { AgentIcon } from '../components/Icons';

const DEPTS = ['All', 'Command', 'Strategy', 'Production', 'Post-Production', 'Growth'] as const;

export const AgentsPage: React.FC = () => {
  const { agents, tasks, messages, navigate } = useAgency();
  const [query, setQuery] = useState('');
  const [dept, setDept] = useState<string>('All');

  const filtered = useMemo(() => {
    return agents.filter((a) => {
      const matchDept = dept === 'All' || a.department === dept;
      const q = query.trim().toLowerCase();
      const matchQ =
        !q ||
        a.name.toLowerCase().includes(q) ||
        a.role.toLowerCase().includes(q) ||
        a.code.toLowerCase().includes(q) ||
        a.description.toLowerCase().includes(q);
      return matchDept && matchQ;
    });
  }, [agents, dept, query]);

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>AI Agent Team</h1>
          <p className="page-subtitle">
            Tap any agent to chat directly, or open Team War Room to talk with everyone together.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate({ name: 'war_room' })}>
          <Users size={16} /> Team War Room
        </button>
      </div>

      <div className="row" style={{ position: 'relative' }}>
        <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: 13 }} />
        <input
          className="input"
          style={{ paddingLeft: 38 }}
          placeholder="Search agents by name, role, or code..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      <div className="tabs" style={{ marginBottom: 0 }}>
        {DEPTS.map((d) => (
          <button key={d} className={`tab-btn ${dept === d ? 'active' : ''}`} onClick={() => setDept(d)}>
            {d}
          </button>
        ))}
      </div>

      <div className="grid-2">
        {filtered.map((agent) => {
          const openCount = tasks.filter((t) => t.assignedAgentId === agent.id && t.status !== 'Completed').length;
          const msgCount = messages.filter((m) => m.agentId === agent.id).length;
          const statusColor = !agent.enabled
            ? 'var(--text-muted)'
            : agent.status === 'error'
              ? 'var(--danger)'
              : 'var(--success)';

          return (
            <div key={agent.id} className="card card-interactive stack gap-3">
              <div className="row-between" style={{ alignItems: 'flex-start' }}>
                <div className="row gap-3" style={{ minWidth: 0 }}>
                  <div className="agent-avatar">
                    <AgentIcon icon={agent.icon} size={20} color={agent.accentHex} />
                    <span className="avatar-status-dot" style={{ background: statusColor }} />
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div className="row-wrap" style={{ gap: 6 }}>
                      <strong style={{ fontSize: '0.96rem' }}>{agent.name}</strong>
                      <span className="mono badge badge-neutral" style={{ fontSize: '0.66rem' }}>{agent.code}</span>
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>{agent.role}</div>
                  </div>
                </div>
                <span className={`badge ${agent.performanceScore >= 90 ? 'badge-success' : agent.performanceScore >= 75 ? 'badge-warning' : 'badge-danger'}`}>
                  {agent.performanceScore}/100
                </span>
              </div>

              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                {agent.description}
              </p>

              <div className="row-wrap" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                <span className="badge badge-neutral">{agent.department}</span>
                <span className="badge badge-neutral">{openCount} open task(s)</span>
                <span className="badge badge-neutral">{msgCount} message(s)</span>
                {!agent.enabled && <span className="badge badge-danger">Disabled</span>}
              </div>

              <div className="row gap-2">
                <button
                  className="btn btn-primary btn-sm"
                  style={{ flex: 1 }}
                  onClick={() => navigate({ name: 'agent_chat', agentId: agent.id })}
                >
                  <MessageSquare size={14} />
                  Chat & Voice
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => navigate({ name: 'agent_profile', agentId: agent.id })}
                >
                  <UserCheck size={14} />
                  Profile
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
