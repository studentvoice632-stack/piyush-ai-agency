import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckSquare,
  Crown,
  Film,
  Mic,
  Plus,
  Send,
  ShieldAlert,
  TrendingUp,
} from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { ModeBanner } from '../components/ModeBanner';
import { AgentIcon } from '../components/Icons';
import { getProjectCompletionPct } from '../services/workflowEngine';

export const DashboardPage: React.FC = () => {
  const {
    settings,
    agents,
    projects,
    tasks,
    approvals,
    notifications,
    activities,
    complaints,
    navigate,
    sendChatMessage,
  } = useAgency();

  const [quickMsg, setQuickMsg] = useState('');
  const [sending, setSending] = useState(false);

  const onlineAgents = agents.filter((a) => a.enabled && a.status !== 'disabled').length;
  const activeProjects = projects.filter((p) => p.status !== 'completed').length;
  const completedProjects = projects.filter((p) => p.status === 'completed').length;
  const pendingTasks = tasks.filter((t) => t.status !== 'Completed').length;
  const pendingApprovals = approvals.filter((a) => a.status === 'pending').length;
  const openComplaints = complaints.filter((c) => c.status !== 'resolved' && c.status !== 'dismissed').length;

  const recentActivities = activities.slice(0, 6);
  const latestNotifications = notifications.slice(0, 4);

  const handleQuickChat = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = quickMsg.trim();
    if (!txt) return;
    setSending(true);
    setQuickMsg('');
    await sendChatMessage({
      agentId: 'manager',
      text: txt,
      projectId: projects[0]?.id ?? null,
    });
    setSending(false);
    navigate({ name: 'agent_chat', agentId: 'manager' });
  };

  return (
    <div className="stack gap-5 fade-in">
      <ModeBanner />

      <div className="page-header" style={{ marginBottom: 4 }}>
        <div>
          <h1>Command Center</h1>
          <p className="page-subtitle">
            Welcome back, {settings.ownerName}. {onlineAgents} of {agents.length} agents standing by.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => navigate({ name: 'inbox' })}>
          <Plus size={17} />
          New Reel Project
        </button>
      </div>

      {/* 6 Required KPI Cards */}
      <section className="kpi-grid" aria-label="Agency summary metrics">
        <button className="kpi-card" onClick={() => navigate({ name: 'agents' })}>
          <span className="kpi-label">Total Agents</span>
          <span className="kpi-value">{agents.length}</span>
          <span className="kpi-meta">1 Manager · 12 Pros</span>
        </button>
        <button className="kpi-card" onClick={() => navigate({ name: 'agents' })}>
          <span className="kpi-label">Online Agents</span>
          <span className="kpi-value" style={{ color: 'var(--success)' }}>{onlineAgents}</span>
          <span className="kpi-meta">Enabled & ready</span>
        </button>
        <button className="kpi-card" onClick={() => navigate({ name: 'projects' })}>
          <span className="kpi-label">Active Projects</span>
          <span className="kpi-value" style={{ color: 'var(--accent)' }}>{activeProjects}</span>
          <span className="kpi-meta">In production</span>
        </button>
        <button className="kpi-card" onClick={() => navigate({ name: 'tasks' })}>
          <span className="kpi-label">Pending Tasks</span>
          <span className="kpi-value">{pendingTasks}</span>
          <span className="kpi-meta">Across queue</span>
        </button>
        <button className="kpi-card" onClick={() => navigate({ name: 'projects' })}>
          <span className="kpi-label">Completed</span>
          <span className="kpi-value" style={{ color: 'var(--info)' }}>{completedProjects}</span>
          <span className="kpi-meta">Approved reels</span>
        </button>
        <button className="kpi-card" onClick={() => navigate({ name: 'approvals' })}>
          <span className="kpi-label">Need Approval</span>
          <span className="kpi-value" style={{ color: pendingApprovals > 0 ? 'var(--warning)' : 'var(--text-primary)' }}>
            {pendingApprovals}
          </span>
          <span className="kpi-meta">Owner gate</span>
        </button>
      </section>

      {/* Quick Chat with AI Manager */}
      <section className="card stack gap-3">
        <div className="row-between">
          <div className="row gap-2">
            <div className="agent-avatar sm" style={{ borderColor: 'var(--accent-border)', background: 'var(--accent-soft)' }}>
              <Crown size={17} color="var(--accent)" />
            </div>
            <div>
              <h3 style={{ fontSize: '0.94rem' }}>Quick Chat with AI Manager</h3>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Give orders like “Show me today's pending work” or “Ask the Strategist to improve the script”
              </p>
            </div>
          </div>
          <div className="row-wrap">
            <button
              className="btn btn-sm btn-primary"
              onClick={() => navigate({ name: 'war_room' })}
            >
              Team War Room
            </button>
            <button
              className="btn btn-sm btn-secondary"
              onClick={() => navigate({ name: 'agent_chat', agentId: 'manager' })}
            >
              Manager Chat
            </button>
          </div>
        </div>

        <form className="quick-bar" onSubmit={handleQuickChat}>
          <input
            className="input"
            style={{ background: 'transparent', border: 'none', padding: '0 4px', minHeight: 36 }}
            placeholder="Command your AI Manager..."
            value={quickMsg}
            onChange={(e) => setQuickMsg(e.target.value)}
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={sending || !quickMsg.trim()}>
            <Send size={14} />
            {sending ? '...' : 'Send'}
          </button>
        </form>

        <div className="row-wrap">
          {[
            "Show me today's pending work",
            'Research this Reel',
            'Ask the Strategist to improve the script',
            'Tell the Editor to fix the captions',
          ].map((cmd) => (
            <button
              key={cmd}
              type="button"
              className="tab-btn"
              style={{ fontSize: '0.72rem', padding: '5px 10px' }}
              onClick={() => setQuickMsg(cmd)}
            >
              {cmd}
            </button>
          ))}
        </div>
      </section>

      {/* Studio Quick Shortcuts */}
      <section className="grid-3">
        {[
          { label: 'Recording Studio', desc: 'Record scene voiceovers on phone', icon: Mic, color: '#F472B6', route: 'studio' as const },
          { label: 'Video Editor', desc: 'Sync scenes, SRT & WebM preview', icon: Film, color: '#60A5FA', route: 'editor' as const },
          { label: 'Task Center', desc: `${pendingTasks} open task(s) in queue`, icon: CheckSquare, color: '#38BDF8', route: 'tasks' as const },
          { label: 'Approvals', desc: `${pendingApprovals} waiting for Piyush`, icon: ShieldAlert, color: '#E6A93C', route: 'approvals' as const },
          { label: 'Complaints', desc: `${openComplaints} open accountability item(s)`, icon: AlertTriangle, color: '#EF4444', route: 'complaints' as const },
          { label: 'Growth Analytics', desc: 'Log real Instagram Reel metrics', icon: TrendingUp, color: '#22C55E', route: 'growth' as const },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.route}
              className="card card-compact card-interactive row gap-3"
              style={{ textAlign: 'left', width: '100%' }}
              onClick={() => navigate({ name: item.route })}
            >
              <div className="agent-avatar sm">
                <Icon size={17} color={item.color} />
              </div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: '0.86rem', fontWeight: 600 }}>{item.label}</div>
                <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{item.desc}</div>
              </div>
              <ArrowRight size={15} color="var(--text-muted)" />
            </button>
          );
        })}
      </section>

      {/* Active Projects Preview */}
      {projects.length > 0 && (
        <section className="card stack gap-3">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span className="section-title">Active Reel Projects</span>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate({ name: 'projects' })}>
              View All ({projects.length})
            </button>
          </div>
          <div className="grid-2">
            {projects.slice(0, 4).map((p) => {
              const pct = getProjectCompletionPct(p);
              return (
                <button
                  key={p.id}
                  className="card-compact card-interactive stack gap-2"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', textAlign: 'left', width: '100%' }}
                  onClick={() => navigate({ name: 'project_detail', projectId: p.id })}
                >
                  <div className="row-between">
                    <span className="mono badge badge-accent">{p.code}</span>
                    {p.isDemoData && <span className="badge badge-warning">DEMO</span>}
                  </div>
                  <strong style={{ fontSize: '0.88rem' }}>{p.title}</strong>
                  <div className="row-between" style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    <span>{p.scenes.length} scene(s)</span>
                    <span className="mono">{pct}% complete</span>
                  </div>
                  <div className="progress-track">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Recent Activities & Notifications */}
      <div className="grid-2">
        <section className="card stack gap-3">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span className="section-title">
              <Activity size={16} color="var(--accent)" /> Recent Agent Activities
            </span>
          </div>
          {recentActivities.length === 0 ? (
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              No activities logged yet. Create a Reel project or chat with an agent.
            </p>
          ) : (
            <div>
              {recentActivities.map((act) => {
                const ag = agents.find((a) => a.id === act.agentId);
                return (
                  <div key={act.id} className="list-item">
                    <div className="row gap-2" style={{ minWidth: 0, flex: 1 }}>
                      {ag ? (
                        <div className="agent-avatar sm">
                          <AgentIcon icon={ag.icon} size={15} color={ag.accentHex} />
                        </div>
                      ) : (
                        <div className="agent-avatar sm">
                          <Crown size={15} color="var(--accent)" />
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                          {ag?.name ?? 'Owner'} · {act.action}
                        </div>
                        <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {act.detail}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="card stack gap-3">
          <div className="section-header" style={{ marginBottom: 0 }}>
            <span className="section-title">
              <Bell size={16} color="var(--info)" /> Notifications
            </span>
            <button className="btn btn-ghost btn-sm" onClick={() => navigate({ name: 'notifications' })}>
              Open All
            </button>
          </div>
          {latestNotifications.length === 0 ? (
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>You are all caught up.</p>
          ) : (
            <div>
              {latestNotifications.map((n) => (
                <div key={n.id} className="list-item">
                  <div style={{ minWidth: 0 }}>
                    <div className="row gap-2">
                      {!n.read && <span className="dot dot-warning" />}
                      <strong style={{ fontSize: '0.82rem' }}>{n.title}</strong>
                    </div>
                    <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: 2 }}>{n.body}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
