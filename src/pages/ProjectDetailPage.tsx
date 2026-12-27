import React, { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Film,
  Mic,
  Palette,
  Play,
  Plus,
  Send,
  ShieldCheck,
  Sparkles,
  Upload,
  Zap,
} from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { PIPELINE_STAGES } from '../data/agents';
import { AssetPreview } from '../components/AssetPreview';
import { AudioRecorder } from '../components/AudioRecorder';
import { getProjectCompletionPct } from '../services/workflowEngine';

type TabKey = 'overview' | 'research' | 'script' | 'blueprint' | 'assets' | 'voice' | 'audit';

export const ProjectDetailPage: React.FC = () => {
  const {
    route,
    projects,
    assets,
    navigate,
    runStageAction,
    updateProject,
    saveScriptVersion,
    updateProjectScenes,
    attachSceneMedia,
    saveSceneVoiceRecording,
    generateSceneAIImage,
    generateSceneStudioSlide,
    generateAllMissingSlides,
    runFullAutoPipeline,
    toast,
  } = useAgency();

  const project = projects.find((p) => p.id === route.projectId) ?? projects[0];
  const [tab, setTab] = useState<TabKey>('overview');
  const [busyStage, setBusyStage] = useState<string | null>(null);
  const [autoStep, setAutoStep] = useState('');
  const [genSceneId, setGenSceneId] = useState<string | null>(null);

  const [newTitle, setNewTitle] = useState('');
  const [newHook, setNewHook] = useState('');
  const [newBody, setNewBody] = useState('');
  const [newCta, setNewCta] = useState('');

  if (!project) {
    return (
      <div className="empty-state">
        <h3>No project selected</h3>
        <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'inbox' })}>Create Reel Project</button>
      </div>
    );
  }

  const pct = getProjectCompletionPct(project);
  const projectAssets = assets.filter((a) => a.projectId === project.id);

  const triggerStage = async (stageKey: (typeof PIPELINE_STAGES)[number]['key']) => {
    setBusyStage(stageKey);
    try {
      await runStageAction(project.id, stageKey);
    } finally {
      setBusyStage(null);
    }
  };

  const handleSaveManualScript = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHook.trim() || !newBody.trim()) {
      toast('Enter at least a hook and script body.', 'warning');
      return;
    }
    await saveScriptVersion(project.id, {
      title: newTitle.trim() || `${project.title} — Custom Draft`,
      hook: newHook.trim(),
      body: newBody.trim(),
      cta: newCta.trim() || 'Save this for your next Reel.',
      creativeNotes: 'Written manually by Piyush.',
      source: 'owner',
      status: 'draft',
    });
    setNewTitle('');
    setNewHook('');
    setNewBody('');
    setNewCta('');
  };

  return (
    <div className="stack gap-4 fade-in">
      {/* Header Summary */}
      <div className="card stack gap-3">
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
          <div>
            <div className="row-wrap" style={{ gap: 6, marginBottom: 4 }}>
              <span className="mono badge badge-accent">{project.code}</span>
              {project.isDemoData && <span className="badge badge-warning">DEMO SAMPLE</span>}
              <span className="badge badge-neutral">{project.niche}</span>
            </div>
            <h1 style={{ fontSize: '1.3rem' }}>{project.title}</h1>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>{project.goal}</p>
          </div>
          <div className="row-wrap">
            <button
              className="btn btn-success btn-sm"
              disabled={!!autoStep}
              onClick={async () => {
                await runFullAutoPipeline(project.id, (lbl) => setAutoStep(lbl));
              }}
            >
              <Zap size={14} /> {autoStep ? 'Running Team...' : 'Run Full Auto-Pipeline'}
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate({ name: 'editor', projectId: project.id })}>
              <Film size={14} /> Editor
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'publishing', projectId: project.id })}>
              <Send size={14} /> Publish
            </button>
          </div>
        </div>

        {autoStep && (
          <div className="card-compact" style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', color: '#86efac', fontSize: '0.78rem' }}>
            ⚡ {autoStep}
          </div>
        )}

        <div className="stack" style={{ gap: 5 }}>
          <div className="row-between" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
            <span>Workflow Progress ({pct}%)</span>
            <span className="mono">{project.finalVideoRendered ? 'Video Rendered' : 'Unrendered'}</span>
          </div>
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs" style={{ marginBottom: 0 }}>
        {[
          { k: 'overview', label: 'Pipeline' },
          { k: 'research', label: 'Research' },
          { k: 'script', label: `Scripts (${project.scriptVersions.length})` },
          { k: 'blueprint', label: `Blueprint (${project.scenes.length})` },
          { k: 'assets', label: `Assets (${projectAssets.length})` },
          { k: 'voice', label: 'Voice Studio' },
          { k: 'audit', label: `Audits (${project.qualityReports.length})` },
        ].map((t) => (
          <button key={t.k} className={`tab-btn ${tab === t.k ? 'active' : ''}`} onClick={() => setTab(t.k as TabKey)}>
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW / PIPELINE */}
      {tab === 'overview' && (
        <div className="stack gap-3">
          <div className="pipeline-grid">
            {PIPELINE_STAGES.map((st, idx) => {
              const status = project.stageStatus[st.key];
              const cls = status === 'approved' ? 'done' : status === 'revision_required' || status === 'blocked' ? 'issue' : status === 'in_progress' ? 'active' : '';
              return (
                <div key={st.key} className={`pipeline-step ${cls}`}>
                  <span className="mono" style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>0{idx + 1}</span>
                  <strong style={{ fontSize: '0.79rem' }}>{st.shortLabel}</strong>
                  <span style={{ fontSize: '0.68rem', color: status === 'approved' ? 'var(--success)' : status === 'revision_required' ? '#fca5a5' : 'var(--text-secondary)' }}>
                    {status.replace('_', ' ')}
                  </span>
                  <button
                    className="btn btn-sm btn-secondary"
                    style={{ marginTop: 6, minHeight: 28, fontSize: '0.7rem' }}
                    disabled={busyStage === st.key}
                    onClick={() => triggerStage(st.key)}
                  >
                    <Play size={11} /> {busyStage === st.key ? '...' : 'Run'}
                  </button>
                </div>
              );
            })}
          </div>

          <div className="card stack gap-2">
            <h3>Reference & Notes</h3>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              <strong>URL:</strong> {project.referenceUrl || 'None supplied'}
            </p>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>
              {project.referenceNotes || 'No notes provided.'}
            </p>
            {project.researchLimitationsNote && (
              <div className="row gap-2" style={{ padding: 10, borderRadius: 10, background: 'var(--warning-soft)', color: '#fde68a', fontSize: '0.76rem' }}>
                <AlertCircle size={15} style={{ flexShrink: 0 }} />
                <span>{project.researchLimitationsNote}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* RESEARCH */}
      {tab === 'research' && (
        <div className="card stack gap-3">
          <div className="row-between">
            <h3>Agent 01 — Research Report</h3>
            <button className="btn btn-primary btn-sm" onClick={() => triggerStage('research')} disabled={busyStage === 'research'}>
              {busyStage === 'research' ? 'Generating...' : 'Run Researcher'}
            </button>
          </div>
          {project.researchSource && (
            <span className={`badge ${project.researchSource === 'real_ai' ? 'badge-success' : project.researchSource === 'manual_template' ? 'badge-info' : 'badge-warning'}`} style={{ alignSelf: 'flex-start' }}>
              Source: {project.researchSource.replace('_', ' ')}
            </span>
          )}
          <textarea
            className="textarea"
            style={{ minHeight: 220 }}
            value={project.researchReport}
            placeholder="Run Researcher or paste your research notes here..."
            onChange={(e) => updateProject(project.id, (p) => ({ ...p, researchReport: e.target.value }))}
          />
        </div>
      )}

      {/* SCRIPT & QA */}
      {tab === 'script' && (
        <div className="stack gap-4">
          <div className="row-wrap">
            <button className="btn btn-primary btn-sm" onClick={() => triggerStage('script')} disabled={busyStage === 'script'}>
              Draft via Strategist
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => triggerStage('quality_check')} disabled={busyStage === 'quality_check'}>
              <ShieldCheck size={14} /> Run Quality Inspector QA
            </button>
          </div>

          {project.scriptVersions.slice().reverse().map((sv) => (
            <div key={sv.id} className="card stack gap-2">
              <div className="row-between">
                <strong>v{sv.version} · {sv.title}</strong>
                <div className="row gap-2">
                  <span className="badge badge-neutral">{sv.source.replace('_', ' ')}</span>
                  <span className={`badge ${sv.status === 'approved' ? 'badge-success' : sv.status === 'rejected' ? 'badge-danger' : 'badge-warning'}`}>
                    {sv.status}
                  </span>
                </div>
              </div>
              <div style={{ fontSize: '0.84rem' }}>
                <strong style={{ color: 'var(--accent)' }}>Hook (0–3s): </strong>
                {sv.hook}
              </div>
              <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.84rem', color: 'var(--text-secondary)', background: 'var(--bg-elevated)', padding: 12, borderRadius: 10 }}>
                {sv.body}
              </pre>
              <div style={{ fontSize: '0.84rem' }}>
                <strong style={{ color: 'var(--success)' }}>CTA: </strong>
                {sv.cta}
              </div>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Notes: {sv.creativeNotes}</p>
            </div>
          ))}

          <form className="card stack gap-3" onSubmit={handleSaveManualScript}>
            <h3>Write / Save Manual Script Version</h3>
            <input className="input" placeholder="Script title" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
            <input className="input" placeholder="Opening Hook (0–3s) *" value={newHook} onChange={(e) => setNewHook(e.target.value)} required />
            <textarea className="textarea" placeholder="Scene-by-scene dialogue body *" value={newBody} onChange={(e) => setNewBody(e.target.value)} required />
            <input className="input" placeholder="Ending CTA" value={newCta} onChange={(e) => setNewCta(e.target.value)} />
            <button type="submit" className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start' }}>
              <Plus size={14} /> Save Script Version
            </button>
          </form>
        </div>
      )}

      {/* BLUEPRINT & PROMPTS */}
      {tab === 'blueprint' && (
        <div className="stack gap-3">
          <div className="row-wrap">
            <button className="btn btn-primary btn-sm" onClick={() => triggerStage('blueprint')}>
              Generate Blueprint from Script
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => triggerStage('prompts')}>
              Lock Visual Prompts
            </button>
          </div>
          {project.scenes.length === 0 ? (
            <div className="empty-state">
              <p>No scenes yet. Click “Generate Blueprint from Script” to build scene cards automatically.</p>
            </div>
          ) : (
            project.scenes.map((scn) => (
              <div key={scn.id} className="card stack gap-3">
                <div className="row-between">
                  <div className="row gap-2">
                    <span className="mono badge badge-accent">SCENE {scn.sceneNumber}</span>
                    <span className="mono badge badge-neutral">{scn.durationSec}s</span>
                    {scn.piyushFaceRequired && <span className="badge badge-info">Face</span>}
                    {scn.piyushVoiceRequired && <span className="badge badge-warning">Voice</span>}
                  </div>
                  <span className="badge badge-neutral">{scn.aspectRatio}</span>
                </div>
                <div className="field">
                  <label className="field-label">Dialogue / Voiceover</label>
                  <textarea
                    className="textarea"
                    style={{ minHeight: 62 }}
                    value={scn.dialogue}
                    onChange={(e) =>
                      updateProjectScenes(
                        project.id,
                        project.scenes.map((s) => (s.id === scn.id ? { ...s, dialogue: e.target.value } : s))
                      )
                    }
                  />
                </div>
                <div className="grid-2">
                  <div className="field">
                    <label className="field-label">On-Screen Caption</label>
                    <input
                      className="input"
                      value={scn.caption}
                      onChange={(e) =>
                        updateProjectScenes(
                          project.id,
                          project.scenes.map((s) => (s.id === scn.id ? { ...s, caption: e.target.value } : s))
                        )
                      }
                    />
                  </div>
                  <div className="field">
                    <label className="field-label">Camera & Transition</label>
                    <input
                      className="input"
                      value={scn.cameraInstructions}
                      onChange={(e) =>
                        updateProjectScenes(
                          project.id,
                          project.scenes.map((s) => (s.id === scn.id ? { ...s, cameraInstructions: e.target.value } : s))
                        )
                      }
                    />
                  </div>
                </div>
                <div className="card-compact" style={{ background: 'var(--bg-elevated)', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  <div><strong style={{ color: 'var(--accent)' }}>Image Prompt:</strong> {scn.imagePrompt}</div>
                  <div style={{ marginTop: 4 }}><strong style={{ color: 'var(--info)' }}>Video Prompt:</strong> {scn.videoPrompt}</div>
                  <div style={{ marginTop: 4 }}><strong>SFX:</strong> {scn.soundEffects} · <strong>Music:</strong> {scn.backgroundMusic}</div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ASSETS */}
      {tab === 'assets' && (
        <div className="stack gap-3">
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Creator 2 tracks & creates real files. Generate instant 1080×1920 Studio Slides, free AI images (1/45s), or upload footage.
            </p>
            <div className="row-wrap">
              <button
                className="btn btn-primary btn-sm"
                disabled={genSceneId === 'all'}
                onClick={async () => {
                  setGenSceneId('all');
                  await generateAllMissingSlides(project.id);
                  setGenSceneId(null);
                }}
              >
                <Palette size={14} /> {genSceneId === 'all' ? 'Creating...' : 'Create All Missing Slides'}
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => triggerStage('assets')}>
                Verify Assets
              </button>
            </div>
          </div>

          <div className="grid-2">
            {project.scenes.map((scn) => {
              const media = assets.find((a) => a.id === scn.mediaAssetId);
              const isBusy = genSceneId === scn.id;
              return (
                <div key={scn.id} className="card stack gap-2">
                  <div className="row-between">
                    <strong>Scene {scn.sceneNumber}</strong>
                    <span className={`badge ${media ? 'badge-success' : 'badge-danger'}`}>
                      {media ? 'Real File Saved' : 'Missing'}
                    </span>
                  </div>
                  {media ? (
                    <AssetPreview asset={media} style={{ width: '100%', maxHeight: 190, borderRadius: 10 }} />
                  ) : (
                    <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Prompt: {scn.imagePrompt}</p>
                  )}
                  <div className="row-wrap">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={isBusy}
                      onClick={async () => {
                        setGenSceneId(scn.id);
                        await generateSceneStudioSlide(project.id, scn.id);
                        setGenSceneId(null);
                      }}
                    >
                      <Palette size={13} /> {isBusy ? '...' : 'Studio Slide PNG'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={isBusy}
                      onClick={async () => {
                        setGenSceneId(scn.id);
                        await generateSceneAIImage(project.id, scn.id);
                        setGenSceneId(null);
                      }}
                    >
                      <Sparkles size={13} /> {isBusy ? 'Generating...' : 'AI Image (Free)'}
                    </button>
                  </div>
                  <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer', alignSelf: 'flex-start' }}>
                    <Upload size={13} /> {media ? 'Replace with Upload' : 'Upload Photo / Video'}
                    <input
                      type="file"
                      accept="image/*,video/*"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) attachSceneMedia(project.id, scn.id, f);
                      }}
                    />
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VOICE */}
      {tab === 'voice' && (
        <div className="stack gap-3">
          <div className="row-between">
            <h3 className="row gap-2"><Mic size={17} color="#F472B6" /> Voice Coordinator Cues</h3>
            <button className="btn btn-secondary btn-sm" onClick={() => triggerStage('voice')}>
              Verify Voice Pack
            </button>
          </div>
          {project.scenes.filter((s) => s.piyushVoiceRequired).map((scn) => {
            const voiceAsset = assets.find((a) => a.id === scn.voiceAssetId);
            return (
              <div key={scn.id} className="card stack gap-3">
                <div className="row-between">
                  <strong>Scene {scn.sceneNumber} ({scn.durationSec}s)</strong>
                  <span className={`badge ${voiceAsset ? 'badge-success' : 'badge-warning'}`}>
                    {voiceAsset ? 'Recorded' : 'Pending Take'}
                  </span>
                </div>
                <p style={{ fontSize: '0.88rem', color: 'var(--text-primary)', background: 'var(--bg-elevated)', padding: 12, borderRadius: 10 }}>
                  “{scn.dialogue}”
                </p>
                {voiceAsset && <AssetPreview asset={voiceAsset} />}
                <AudioRecorder
                  compact
                  submitLabel={voiceAsset ? 'Replace Take' : 'Submit Recording'}
                  onSubmit={(blob, dur) => saveSceneVoiceRecording(project.id, scn.id, blob, dur)}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* AUDITS */}
      {tab === 'audit' && (
        <div className="stack gap-3">
          <div className="row-wrap">
            <button className="btn btn-primary btn-sm" onClick={() => triggerStage('final_audit')}>
              <CheckCircle2 size={14} /> Run Final Auditor Check
            </button>
          </div>
          {project.qualityReports.length === 0 ? (
            <div className="empty-state">
              <p>No audit reports recorded yet. Run Quality Inspector or Final Auditor to generate one.</p>
            </div>
          ) : (
            project.qualityReports.map((rep) => (
              <div key={rep.id} className="card stack gap-2">
                <div className="row-between">
                  <strong>{rep.auditorAgentId.toUpperCase()} · {rep.targetType.replace('_', ' ')}</strong>
                  <span className={`badge ${rep.status === 'APPROVED' ? 'badge-success' : rep.status === 'REJECTED' ? 'badge-danger' : 'badge-warning'}`}>
                    {rep.status}
                  </span>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>{rep.summary}</p>
                <div className="stack" style={{ gap: 5 }}>
                  {rep.checks.map((chk) => (
                    <div key={chk.label} className="row gap-2" style={{ fontSize: '0.78rem' }}>
                      <span className={`dot ${chk.passed ? 'dot-success' : 'dot-danger'}`} />
                      <strong>{chk.label}:</strong>
                      <span style={{ color: 'var(--text-muted)' }}>{chk.note}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
