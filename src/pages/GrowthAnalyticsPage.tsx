import React, { useState } from 'react';
import { Plus, Trash2, TrendingUp, X } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';

export const GrowthAnalyticsPage: React.FC = () => {
  const { growthEntries, addGrowthEntry, deleteGrowthEntry } = useAgency();
  const [showAdd, setShowAdd] = useState(false);

  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [reelTitle, setReelTitle] = useState('');
  const [views, setViews] = useState('');
  const [likes, setLikes] = useState('');
  const [comments, setComments] = useState('');
  const [shares, setShares] = useState('');
  const [saves, setSaves] = useState('');
  const [notes, setNotes] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reelTitle.trim()) return;
    await addGrowthEntry({
      date,
      reelTitle: reelTitle.trim(),
      views: Math.max(0, Number(views) || 0),
      likes: Math.max(0, Number(likes) || 0),
      comments: Math.max(0, Number(comments) || 0),
      shares: Math.max(0, Number(shares) || 0),
      saves: Math.max(0, Number(saves) || 0),
      notes: notes.trim(),
    });
    setReelTitle('');
    setViews('');
    setLikes('');
    setComments('');
    setShares('');
    setSaves('');
    setNotes('');
    setShowAdd(false);
  };

  const totalViews = growthEntries.reduce((s, e) => s + e.views, 0);
  const totalSaves = growthEntries.reduce((s, e) => s + e.saves, 0);
  const totalShares = growthEntries.reduce((s, e) => s + e.shares, 0);
  const saveRate = totalViews > 0 ? ((totalSaves / totalViews) * 100).toFixed(1) : '—';
  const maxViews = Math.max(1, ...growthEntries.map((e) => e.views));

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Growth Analytics</h1>
          <p className="page-subtitle">
            Agent 12 — Growth Advisor. Zero fabricated data: every metric below comes strictly from real Instagram Insights you log.
          </p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowAdd(true)}>
          <Plus size={16} /> Log Real Reel Metrics
        </button>
      </div>

      <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))' }}>
        <div className="kpi-card">
          <span className="kpi-label">Logged Reels</span>
          <span className="kpi-value">{growthEntries.length}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total Views</span>
          <span className="kpi-value">{growthEntries.length ? totalViews.toLocaleString() : '—'}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total Saves</span>
          <span className="kpi-value" style={{ color: 'var(--accent)' }}>{growthEntries.length ? totalSaves.toLocaleString() : '—'}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Total Shares</span>
          <span className="kpi-value" style={{ color: 'var(--success)' }}>{growthEntries.length ? totalShares.toLocaleString() : '—'}</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Save Rate</span>
          <span className="kpi-value">{saveRate === '—' ? '—' : `${saveRate}%`}</span>
        </div>
      </div>

      {growthEntries.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><TrendingUp size={22} /></div>
          <h3>No analytics logged yet</h3>
          <p style={{ fontSize: '0.82rem', maxWidth: 380 }}>
            Piyush AI Agency refuses to invent fake follower counts or views. After publishing a Reel, tap “Log Real Reel Metrics” to track true performance trends.
          </p>
          <button className="btn btn-primary btn-sm" onClick={() => setShowAdd(true)}>
            Log First Reel
          </button>
        </div>
      ) : (
        <>
          <div className="card stack gap-3">
            <h3>Views Comparison (Real Data)</h3>
            <div className="stack gap-2">
              {growthEntries.slice(0, 10).map((e) => (
                <div key={e.id} className="stack" style={{ gap: 4 }}>
                  <div className="row-between" style={{ fontSize: '0.8rem' }}>
                    <span>{e.reelTitle} <span style={{ color: 'var(--text-muted)' }}>({e.date})</span></span>
                    <span className="mono">{e.views.toLocaleString()} views</span>
                  </div>
                  <div className="progress-track" style={{ height: 8 }}>
                    <div className="progress-fill" style={{ width: `${(e.views / maxViews) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card stack gap-2">
            <h3>Logged Reels History</h3>
            {growthEntries.map((e) => (
              <div key={e.id} className="list-item">
                <div>
                  <strong style={{ fontSize: '0.88rem' }}>{e.reelTitle}</strong>
                  <div className="row-wrap" style={{ marginTop: 4, gap: 6, fontSize: '0.73rem' }}>
                    <span className="mono badge badge-neutral">{e.date}</span>
                    <span className="mono badge badge-neutral">{e.views} views</span>
                    <span className="mono badge badge-neutral">{e.likes} likes</span>
                    <span className="mono badge badge-neutral">{e.comments} cmts</span>
                    <span className="mono badge badge-accent">{e.saves} saves</span>
                    <span className="mono badge badge-success">{e.shares} shares</span>
                  </div>
                  {e.notes && <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 4 }}>{e.notes}</p>}
                </div>
                <button className="btn-icon" onClick={() => deleteGrowthEntry(e.id)} aria-label="Delete entry">
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        </>
      )}

      {showAdd && (
        <div className="modal-backdrop" onClick={() => setShowAdd(false)}>
          <form className="modal-sheet stack gap-3" onClick={(e) => e.stopPropagation()} onSubmit={handleAdd}>
            <div className="row-between">
              <h3>Log Real Instagram Reel Metrics</h3>
              <button type="button" className="btn-icon" onClick={() => setShowAdd(false)}><X size={18} /></button>
            </div>
            <div className="grid-2">
              <div className="field">
                <label className="field-label">Reel Title *</label>
                <input className="input" value={reelTitle} onChange={(e) => setReelTitle(e.target.value)} required />
              </div>
              <div className="field">
                <label className="field-label">Publish Date</label>
                <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              </div>
            </div>
            <div className="grid-3">
              <div className="field"><label className="field-label">Views</label><input className="input mono" type="number" min={0} value={views} onChange={(e) => setViews(e.target.value)} /></div>
              <div className="field"><label className="field-label">Likes</label><input className="input mono" type="number" min={0} value={likes} onChange={(e) => setLikes(e.target.value)} /></div>
              <div className="field"><label className="field-label">Comments</label><input className="input mono" type="number" min={0} value={comments} onChange={(e) => setComments(e.target.value)} /></div>
              <div className="field"><label className="field-label">Shares</label><input className="input mono" type="number" min={0} value={shares} onChange={(e) => setShares(e.target.value)} /></div>
              <div className="field"><label className="field-label">Saves</label><input className="input mono" type="number" min={0} value={saves} onChange={(e) => setSaves(e.target.value)} /></div>
            </div>
            <div className="field">
              <label className="field-label">Notes / Hook Observation</label>
              <textarea className="textarea" style={{ minHeight: 68 }} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What worked or dropped off?" />
            </div>
            <button type="submit" className="btn btn-primary">Save Real Metrics</button>
          </form>
        </div>
      )}
    </div>
  );
};
