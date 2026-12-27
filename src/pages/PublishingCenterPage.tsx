import React, { useState } from 'react';
import { CheckSquare, Copy, Send, ShieldCheck, Square, Upload } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { AssetPreview } from '../components/AssetPreview';

export const PublishingCenterPage: React.FC = () => {
  const {
    route,
    projects,
    assets,
    updateProject,
    saveProjectCover,
    generateProjectCoverArt,
    runStageAction,
    requestApproval,
    navigate,
    toast,
  } = useAgency();
  const [selectedId, setSelectedId] = useState(route.projectId ?? projects[0]?.id ?? '');
  const [busyCover, setBusyCover] = useState<'studio' | 'ai' | 'kit' | null>(null);
  const project = projects.find((p) => p.id === selectedId) ?? projects[0];

  if (!project) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon"><Send size={22} /></div>
        <h3>No projects ready for publishing</h3>
        <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'inbox' })}>Create Reel Project</button>
      </div>
    );
  }

  const pub = project.publishing;
  const coverAsset = assets.find((a) => a.id === (pub.coverAssetId || project.thumbnailAssetId));

  const patchPub = (patch: Partial<typeof pub>) => {
    updateProject(project.id, (p) => ({
      ...p,
      publishing: { ...p.publishing, ...patch },
    }));
  };

  const copyKit = async () => {
    const text = `${pub.caption}\n\n${pub.hashtags.join(' ')}`;
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied caption & hashtags to clipboard!', 'success');
    } catch {
      toast('Could not access clipboard — copy manually.', 'warning');
    }
  };

  const handleRequestFinalApproval = async () => {
    await requestApproval({
      projectId: project.id,
      type: 'publishing',
      title: `${project.code} Final Instagram Publish Approval`,
      summary: `Caption, cover, hashtags, and checklist prepared for "${project.title}".`,
      requestedBy: 'publisher',
    });
    toast('Sent to Approval Center for Piyush’s final sign-off.', 'success');
  };

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Publishing Center</h1>
          <p className="page-subtitle">Agent 11 (Publishing Manager) + Agent 10 (Thumbnail Artist). Always requires Piyush’s final approval.</p>
        </div>
        <div className="row-wrap">
          <button
            className="btn btn-primary btn-sm"
            disabled={busyCover === 'kit'}
            onClick={async () => {
              setBusyCover('kit');
              await runStageAction(project.id, 'publishing');
              setBusyCover(null);
            }}
          >
            {busyCover === 'kit' ? 'Generating...' : 'AI Write Caption Kit'}
          </button>
          <button className="btn btn-secondary btn-sm" onClick={copyKit}>
            <Copy size={14} /> Copy Kit
          </button>
        </div>
      </div>

      <div className="card row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div className="field" style={{ flex: 1, minWidth: 220 }}>
          <label className="field-label">Select Project</label>
          <select className="select" value={project.id} onChange={(e) => setSelectedId(e.target.value)}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
            ))}
          </select>
        </div>
        <span className={`badge ${pub.approvedByOwner ? 'badge-success' : 'badge-warning'}`}>
          {pub.approvedByOwner ? 'Approved by Piyush' : 'Pending Owner Approval'}
        </span>
      </div>

      <div className="grid-2" style={{ alignItems: 'start' }}>
        <div className="card stack gap-3">
          <h3>Instagram Metadata</h3>
          <div className="field">
            <label className="field-label">Opening Hook Line</label>
            <input className="input" value={pub.openingText} onChange={(e) => patchPub({ openingText: e.target.value })} placeholder="First visible line before '...more'" />
          </div>
          <div className="field">
            <label className="field-label">Full Caption</label>
            <textarea className="textarea" style={{ minHeight: 140 }} value={pub.caption} onChange={(e) => patchPub({ caption: e.target.value })} />
          </div>
          <div className="field">
            <label className="field-label">Hashtags (space or comma separated)</label>
            <input
              className="input"
              value={pub.hashtags.join(' ')}
              onChange={(e) => patchPub({ hashtags: e.target.value.split(/[\s,]+/).filter(Boolean) })}
            />
          </div>
          <div className="field">
            <label className="field-label">Searchable Keywords</label>
            <input
              className="input"
              value={pub.keywords.join(', ')}
              onChange={(e) => patchPub({ keywords: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) })}
            />
          </div>
          <div className="field">
            <label className="field-label">Alt Text (Accessibility & Search)</label>
            <input className="input" value={pub.altText} onChange={(e) => patchPub({ altText: e.target.value })} />
          </div>
          <div className="field">
            <label className="field-label">Location Suggestion</label>
            <input className="input" value={pub.locationSuggestion} onChange={(e) => patchPub({ locationSuggestion: e.target.value })} />
          </div>
        </div>

        <div className="stack gap-4">
          <div className="card stack gap-3">
            <h3>Reel Cover (Thumbnail Artist)</h3>
            {coverAsset ? (
              <AssetPreview asset={coverAsset} style={{ width: '100%', maxHeight: 240, borderRadius: 12 }} />
            ) : (
              <div className="card-compact" style={{ background: 'var(--bg-elevated)', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                <strong>Cover Prompt:</strong> {pub.coverPrompt || 'No cover prompt drafted yet.'}
              </div>
            )}
            <div className="row-wrap">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                disabled={!!busyCover}
                onClick={async () => {
                  setBusyCover('studio');
                  await generateProjectCoverArt(project.id, 'studio');
                  setBusyCover(null);
                }}
              >
                {busyCover === 'studio' ? 'Creating...' : 'Create Cover PNG (Instant)'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={!!busyCover}
                onClick={async () => {
                  setBusyCover('ai');
                  await generateProjectCoverArt(project.id, 'ai');
                  setBusyCover(null);
                }}
              >
                {busyCover === 'ai' ? 'Generating...' : 'Free AI Cover (1/45s)'}
              </button>
            </div>
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> {coverAsset ? 'Replace Cover Image' : 'Upload Reel Cover'}
              <input
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) saveProjectCover(project.id, f);
                }}
              />
            </label>
          </div>

          <div className="card stack gap-3">
            <h3>Upload Checklist</h3>
            {pub.checklist.map((item) => (
              <button
                key={item.id}
                type="button"
                className="row gap-2"
                style={{ textAlign: 'left', fontSize: '0.84rem', color: item.done ? 'var(--success)' : 'var(--text-primary)' }}
                onClick={() =>
                  patchPub({
                    checklist: pub.checklist.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)),
                  })
                }
              >
                {item.done ? <CheckSquare size={17} /> : <Square size={17} color="var(--text-muted)" />}
                <span style={{ textDecoration: item.done ? 'line-through' : 'none' }}>{item.label}</span>
              </button>
            ))}
          </div>

          <div className="card stack gap-2" style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            <strong style={{ color: 'var(--text-primary)' }}>Honest Publishing Guide (Zero Budget)</strong>
            <p>{pub.postingRecommendations}</p>
            <p>
              Direct automated posting to Instagram requires Meta Graph API approval for a Business/Creator account plus an online backend server. To stay strictly compliant and zero-cost, export your final video, copy this kit, and post safely inside the Instagram app after your approval below.
            </p>
            <button className="btn btn-primary btn-sm" style={{ marginTop: 6 }} onClick={handleRequestFinalApproval}>
              <ShieldCheck size={15} /> Submit for Owner Final Approval
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
