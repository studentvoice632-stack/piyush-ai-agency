import React, { useMemo, useState } from 'react';
import { ArrowRightLeft, Plus, RotateCw, X } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import type { AgentId, TaskPriority, TaskStatus } from '../types/agency';

const STATUSES: ('All' | TaskStatus)[] = [
  'All',
  'Pending',
  'Assigned',
  'In Progress',
  'Under Review',
  'Revision Required',
  'Completed',
  'Blocked',
];

export const TasksPage: React.FC = () => {
  const { tasks, agents, projects, createTask, updateTaskStatus, handoffTask, retryTask } = useAgency();
  const [statusFilter, setStatusFilter] = useState<'All' | TaskStatus>('All');
  const [agentFilter, setAgentFilter] = useState<string>('all');
  const [showNew, setShowNew] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assignedAgentId, setAssignedAgentId] = useState<AgentId>('researcher');
  const [projectId, setProjectId] = useState<string>(projects[0]?.id ?? '');
  const [priority, setPriority] = useState<TaskPriority>('High');
  const [deadline, setDeadline] = useState('');

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      const mS = statusFilter === 'All' || t.status === statusFilter;
      const mA = agentFilter === 'all' || t.assignedAgentId === agentFilter;
      return mS && mA;
    });
  }, [tasks, statusFilter, agentFilter]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    await createTask({
      projectId: projectId || null,
      assignedAgentId,
      assignedBy: 'owner',
      title: title.trim(),
      description: description.trim() || title.trim(),
      priority,
      deadline: deadline || undefined,
    });
    setTitle('');
    setDescription('');
    setDeadline('');
    setShowNew(false);
  };

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Task Center</h1>
          <p className="page-subtitle">Central queue with retry limits, loop protection, and agent-to-agent handoffs.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowNew(true)}>
          <Plus size={16} /> Assign Task
        </button>
      </div>

      <div className="tabs" style={{ marginBottom: 0 }}>
        {STATUSES.map((s) => (
          <button key={s} className={`tab-btn ${statusFilter === s ? 'active' : ''}`} onClick={() => setStatusFilter(s)}>
            {s}
          </button>
        ))}
      </div>

      <div className="row gap-2" style={{ flexWrap: 'wrap' }}>
        <select
          className="select"
          style={{ maxWidth: 260 }}
          value={agentFilter}
          onChange={(e) => setAgentFilter(e.target.value)}
          aria-label="Filter tasks by agent"
        >
          <option value="all">All Agents</option>
          {agents.map((a) => (
            <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <p>No tasks match the current filter.</p>
        </div>
      ) : (
        <div className="stack gap-3">
          {filtered.map((task) => {
            const agent = agents.find((a) => a.id === task.assignedAgentId);
            const proj = projects.find((p) => p.id === task.projectId);
            return (
              <div key={task.id} className="card stack gap-3">
                <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
                  <div className="row-wrap" style={{ gap: 6 }}>
                    <span className="mono badge badge-accent">{task.id}</span>
                    {proj && <span className="mono badge badge-neutral">{proj.code}</span>}
                    <span className={`badge ${task.priority === 'Urgent' || task.priority === 'High' ? 'badge-warning' : 'badge-neutral'}`}>
                      {task.priority}
                    </span>
                    <span className="badge badge-info">→ {agent?.name ?? task.assignedAgentId}</span>
                  </div>
                  <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Retries {task.retries}/{task.maxRetries}
                  </span>
                </div>

                <div>
                  <h3 style={{ fontSize: '0.96rem' }}>{task.title}</h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', marginTop: 3 }}>{task.description}</p>
                </div>

                {task.errorReports.length > 0 && (
                  <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--danger-soft)', color: '#fca5a5', fontSize: '0.76rem' }}>
                    {task.errorReports[task.errorReports.length - 1]}
                  </div>
                )}

                <div className="row-wrap" style={{ justifyContent: 'space-between' }}>
                  <select
                    className="select"
                    style={{ maxWidth: 190, minHeight: 36, padding: '4px 10px', fontSize: '0.78rem' }}
                    value={task.status}
                    onChange={(e) => updateTaskStatus(task.id, e.target.value as TaskStatus)}
                  >
                    {STATUSES.filter((s) => s !== 'All').map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>

                  <div className="row-wrap">
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => retryTask(task.id)}
                      disabled={task.status === 'Completed'}
                    >
                      <RotateCw size={13} /> Retry
                    </button>
                    {agent && agent.handoffTargets.length > 0 && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => handoffTask(task.id, agent.handoffTargets[0], 'Manual handoff by owner')}
                      >
                        <ArrowRightLeft size={13} /> Hand Off → {agent.handoffTargets[0].toUpperCase()}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showNew && (
        <div className="modal-backdrop" onClick={() => setShowNew(false)}>
          <form className="modal-sheet stack gap-3" onClick={(e) => e.stopPropagation()} onSubmit={handleCreate}>
            <div className="row-between">
              <h3>Assign New Task</h3>
              <button type="button" className="btn-icon" onClick={() => setShowNew(false)}><X size={18} /></button>
            </div>
            <div className="field">
              <label className="field-label">Task Title *</label>
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required placeholder="e.g., Audit Scene 2 caption timing" />
            </div>
            <div className="grid-2">
              <div className="field">
                <label className="field-label">Assign Agent</label>
                <select className="select" value={assignedAgentId} onChange={(e) => setAssignedAgentId(e.target.value as AgentId)}>
                  {agents.map((a) => (
                    <option key={a.id} value={a.id}>{a.code} — {a.name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label">Priority</label>
                <select className="select" value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                  <option value="Urgent">Urgent</option>
                </select>
              </div>
            </div>
            <div className="grid-2">
              <div className="field">
                <label className="field-label">Project (optional)</label>
                <select className="select" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                  <option value="">Agency-wide</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field-label">Deadline (optional)</label>
                <input className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label className="field-label">Description</label>
              <textarea className="textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary">Create & Assign Task</button>
          </form>
        </div>
      )}
    </div>
  );
};
