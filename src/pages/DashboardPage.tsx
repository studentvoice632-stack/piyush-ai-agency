import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Copy,
  Cpu,
  Film,
  Mic,
  PhoneCall,
  Rocket,
  Send,
  Users,
} from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { ModeBanner } from '../components/ModeBanner';
import { AssetPreview } from '../components/AssetPreview';
import { TeamCallOverlay } from '../components/TeamCallOverlay';
import { RealAISetupModal } from '../components/RealAISetupModal';
import { getActiveProvider } from '../services/aiProvider';
import { getAgentVoiceProfile } from '../services/voice';
import { getProjectCompletionPct } from '../services/workflowEngine';
import type { AgentId, PipelineStageKey } from '../types/agency';

interface PipeCardSpec {
  num: string;
  key: PipelineStageKey;
  agentId: AgentId;
  agentName: string;
  roleLabel: string;
}

const PIPE_CARDS: PipeCardSpec[] = [
  { num: '01', key: 'research', agentId: 'researcher', agentName: 'Researcher', roleLabel: 'Topic & Hook Analysis' },
  { num: '02', key: 'script', agentId: 'strategist', agentName: 'Content Strategist', roleLabel: 'Reel Script & Hook' },
  { num: '03', key: 'quality_check', agentId: 'inspector', agentName: 'Quality Inspector', roleLabel: 'Script Quality Check' },
  { num: '04', key: 'blueprint', agentId: 'planner', agentName: 'Video Planner', roleLabel: 'Scene-by-Scene Plan' },
  { num: '05', key: 'prompts', agentId: 'creator1', agentName: 'Creator 1', roleLabel: 'Visual Direction & Prompts' },
  { num: '06', key: 'assets', agentId: 'creator2', agentName: 'Creator 2', roleLabel: 'Real 1080×1920 Visual Files' },
  { num: '07', key: 'voice', agentId: 'voice', agentName: 'Voice Coordinator', roleLabel: 'Aapki Voice Recordings' },
  { num: '08', key: 'editing', agentId: 'editor', agentName: 'Video Editor', roleLabel: 'HD Video + Voice + Music' },
  { num: '09', key: 'final_audit', agentId: 'auditor', agentName: 'Final Auditor', roleLabel: 'Strict Quality Gate' },
  { num: '10', key: 'thumbnail', agentId: 'thumbnail', agentName: 'Thumbnail Artist', roleLabel: 'Reel Cover Image' },
  { num: '11', key: 'publishing', agentId: 'publisher', agentName: 'Publishing Manager', roleLabel: 'Caption, Hashtags & Checklist' },
];

export const DashboardPage: React.FC = () => {
  const {
    settings,
    agents,
    projects,
    assets,
    tasks,
    createReelProject,
    runFullAutoPipeline,
    runStageAction,
    navigate,
    toast,
  } = useAgency();

  const [topic, setTopic] = useState('');
  const [refNotes, setRefNotes] = useState('');
  const [refUrl, setRefUrl] = useState('');
  const [showMoreInput, setShowMoreInput] = useState(false);
  const [running, setRunning] = useState(false);
  const [liveStepLabel, setLiveStepLabel] = useState('');
  const [expandedStage, setExpandedStage] = useState<PipelineStageKey | null>('script');
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [callOpen, setCallOpen] = useState(false);
  const [aiSetupOpen, setAiSetupOpen] = useState(false);

  const isRealAI = settings.operatingMode === 'real_ai' && !!getActiveProvider(settings);
  const activeProject = projects.find((p) => p.id === selectedProjectId) ?? projects[0] ?? null;
  const pct = activeProject ? getProjectCompletionPct(activeProject) : 0;
  const openTasksCount = tasks.filter((t) => t.status !== 'Completed').length;

  const handleStartPipe = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = topic.trim();
    if (!clean) {
      toast('Pehle bataiye aaj kis topic par Reel banana hai!', 'warning');
      return;
    }
    setRunning(true);
    setLiveStepLabel('Project ban raha hai aur team ko kaam diya ja raha hai...');
    try {
      const proj = await createReelProject({
        title: clean,
        goal: 'High retention & practical value',
        niche: settings.defaultNiche,
        referenceUrl: refUrl.trim(),
        referenceNotes: refNotes.trim(),
      });
      setSelectedProjectId(proj.id);
      setTopic('');
      setRefNotes('');
      setRefUrl('');
      setShowMoreInput(false);
      await runFullAutoPipeline(proj.id, (lbl) => setLiveStepLabel(lbl));
    } finally {
      setRunning(false);
      setLiveStepLabel('');
    }
  };

  const statusMeta = (st: string) => {
    if (st === 'approved') return { label: 'DONE', cls: 'badge-success', border: 'rgba(34,197,94,0.38)' };
    if (st === 'in_progress') return { label: 'RUNNING', cls: 'badge-warning', border: 'rgba(230,169,60,0.45)' };
    if (st === 'revision_required' || st === 'blocked') return { label: 'NEEDS FIX', cls: 'badge-danger', border: 'rgba(239,68,68,0.4)' };
    if (st === 'under_review') return { label: 'READY', cls: 'badge-info', border: 'rgba(56,189,248,0.38)' };
    return { label: 'WAITING', cls: 'badge-neutral', border: 'var(--border-subtle)' };
  };

  const renderStageDetails = (key: PipelineStageKey) => {
    if (!activeProject) return null;

    if (key === 'research') {
      return (
        <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: '0.8rem', color: 'var(--text-secondary)', margin: 0 }}>
          {activeProject.researchReport || 'Abhi research report nahi bani hai. Upar "Run Again" dabao.'}
        </pre>
      );
    }

    if (key === 'script') {
      const sv = activeProject.scriptVersions[activeProject.scriptVersions.length - 1];
      if (!sv) return <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Abhi script draft nahi bana.</p>;
      return (
        <div className="stack gap-2" style={{ fontSize: '0.82rem' }}>
          <div><strong style={{ color: 'var(--accent)' }}>Hook:</strong> {sv.hook}</div>
          <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', color: 'var(--text-secondary)', background: 'var(--bg-base)', padding: 10, borderRadius: 8, margin: 0 }}>
            {sv.body}
          </pre>
          <div><strong style={{ color: 'var(--success)' }}>CTA:</strong> {sv.cta}</div>
        </div>
      );
    }

    if (key === 'quality_check' || key === 'final_audit') {
      const target = key === 'quality_check' ? 'script' : 'final_video';
      const rep = activeProject.qualityReports.find((r) => r.targetType === target);
      if (!rep) return <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Abhi check run nahi hua.</p>;
      return (
        <div className="stack gap-2" style={{ fontSize: '0.8rem' }}>
          <strong>Verdict: {rep.status} — {rep.summary}</strong>
          {rep.checks.map((c) => (
            <div key={c.label} className="row gap-2">
              <span className={`dot ${c.passed ? 'dot-success' : 'dot-danger'}`} />
              <span><strong>{c.label}:</strong> {c.note}</span>
            </div>
          ))}
        </div>
      );
    }

    if (key === 'blueprint' || key === 'prompts') {
      if (activeProject.scenes.length === 0) return <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Abhi scenes nahi bane.</p>;
      return (
        <div className="stack gap-2">
          {activeProject.scenes.map((s) => (
            <div key={s.id} style={{ background: 'var(--bg-base)', padding: 10, borderRadius: 8, fontSize: '0.78rem' }}>
              <strong style={{ color: 'var(--accent)' }}>Scene {s.sceneNumber} ({s.durationSec}s) · {s.caption}</strong>
              <p style={{ color: 'var(--text-secondary)', marginTop: 3 }}>
                {key === 'blueprint' ? s.dialogue : `Prompt: ${s.imagePrompt}`}
              </p>
            </div>
          ))}
        </div>
      );
    }

    if (key === 'assets') {
      return (
        <div className="grid-2">
          {activeProject.scenes.map((s) => {
            const media = assets.find((a) => a.id === s.mediaAssetId);
            return (
              <div key={s.id} style={{ background: 'var(--bg-base)', padding: 8, borderRadius: 10 }}>
                <div className="row-between" style={{ fontSize: '0.73rem', marginBottom: 5 }}>
                  <strong>Scene {s.sceneNumber}</strong>
                  <span style={{ color: media ? 'var(--success)' : '#fca5a5' }}>{media ? 'Saved' : 'Missing'}</span>
                </div>
                {media ? <AssetPreview asset={media} style={{ width: '100%', maxHeight: 140, borderRadius: 8 }} /> : null}
              </div>
            );
          })}
        </div>
      );
    }

    if (key === 'voice') {
      const need = activeProject.scenes.filter((s) => s.piyushVoiceRequired);
      const done = need.filter((s) => !!s.voiceAssetId).length;
      return (
        <div className="stack gap-2">
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Aapki voice recordings: <strong>{done} / {need.length}</strong> saved.
          </p>
          <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => navigate({ name: 'studio' })}>
            <Mic size={14} /> Open Recording Studio
          </button>
        </div>
      );
    }

    if (key === 'editing') {
      return (
        <div className="stack gap-2">
          <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
            Final WebM Status: <strong>{activeProject.finalVideoRendered ? 'Rendered & Saved' : 'Abhi render nahi hua'}</strong>
          </p>
          <button className="btn btn-primary btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => navigate({ name: 'editor', projectId: activeProject.id })}>
            <Film size={14} /> Open Video Editor
          </button>
        </div>
      );
    }

    if (key === 'thumbnail') {
      const cover = assets.find((a) => a.id === (activeProject.thumbnailAssetId || activeProject.publishing.coverAssetId));
      return (
        <div className="stack gap-2">
          {cover ? (
            <AssetPreview asset={cover} style={{ width: '100%', maxHeight: 220, borderRadius: 10 }} />
          ) : (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{activeProject.publishing.coverPrompt || 'Cover image pending.'}</p>
          )}
        </div>
      );
    }

    if (key === 'publishing') {
      const pub = activeProject.publishing;
      return (
        <div className="stack gap-2" style={{ fontSize: '0.8rem' }}>
          <pre style={{ whiteSpace: 'pre-wrap', fontFamily: 'inherit', color: 'var(--text-secondary)', background: 'var(--bg-base)', padding: 10, borderRadius: 8, margin: 0 }}>
            {pub.caption || 'Caption pending.'}
          </pre>
          <div style={{ color: 'var(--accent)' }}>{pub.hashtags.join(' ')}</div>
        </div>
      );
    }

    return null;
  };

  const coverAsset = activeProject
    ? assets.find((a) => a.id === (activeProject.thumbnailAssetId || activeProject.publishing.coverAssetId))
    : undefined;

  return (
    <div className="stack gap-5 fade-in" style={{ maxWidth: 780, margin: '0 auto' }}>
      <ModeBanner />

      {!isRealAI && (
        <button
          type="button"
          className="card-compact row-between"
          style={{
            width: '100%',
            background: 'linear-gradient(135deg, rgba(34,211,238,0.12), rgba(34,197,94,0.1))',
            border: '1px solid rgba(34,211,238,0.34)',
            color: '#67e8f9',
            textAlign: 'left',
            gap: 10,
          }}
          onClick={() => setAiSetupOpen(true)}
        >
          <div className="row gap-2" style={{ minWidth: 0, flex: 1 }}>
            <Cpu size={17} style={{ flexShrink: 0 }} />
            <div style={{ fontSize: '0.78rem', lineHeight: 1.35 }}>
              <strong>Free Gemini AI Connect Karein</strong>
              <div style={{ color: '#cbd5e1', fontSize: '0.7rem' }}>Real Brain + Studio Human Voices</div>
            </div>
          </div>
          <strong style={{ fontSize: '0.78rem', flexShrink: 0, color: '#fbbf24' }}>Setup →</strong>
        </button>
      )}

      {/* ============================================================
          PIPE START POINT — Owner sirf yahan topic batata hai!
         ============================================================ */}
      <section className="card stack gap-3" style={{ borderColor: 'var(--accent-border)', boxShadow: '0 8px 34px rgba(245,158,11,0.09)' }}>
        <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <span className="badge badge-accent" style={{ marginBottom: 4 }}>START POINT · REEL PIPE</span>
            <h1 style={{ fontSize: '1.3rem' }}>Aaj Kis Topic Par Reel Banana Hai?</h1>
          </div>
          <button
            type="button"
            className="btn btn-success btn-sm"
            onClick={() => setCallOpen(true)}
          >
            <PhoneCall size={14} /> Call Team ({agents.length})
          </button>
        </div>

        {/* Dead-simple 3-step visual flow */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          <div style={{ background: 'rgba(251,191,36,0.08)', border: '1px solid rgba(251,191,36,0.24)', borderRadius: 10, padding: '7px 8px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#fbbf24' }}>1. TOPIC</div>
            <div style={{ fontSize: '0.64rem', color: 'var(--text-secondary)' }}>Team likhegi</div>
          </div>
          <div style={{ background: 'rgba(34,211,238,0.08)', border: '1px solid rgba(34,211,238,0.24)', borderRadius: 10, padding: '7px 8px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#22d3ee' }}>2. AWAAZ</div>
            <div style={{ fontSize: '0.64rem', color: 'var(--text-secondary)' }}>Padh ke record</div>
          </div>
          <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.24)', borderRadius: 10, padding: '7px 8px', textAlign: 'center' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: '#4ade80' }}>3. HD VIDEO</div>
            <div style={{ fontSize: '0.64rem', color: 'var(--text-secondary)' }}>Beat + Captions</div>
          </div>
        </div>

        <form onSubmit={handleStartPipe} className="stack gap-3">
          <input
            className="input"
            style={{ fontSize: '0.96rem', minHeight: 48 }}
            placeholder="Example: 3 free AI apps for students..."
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            required
          />

          {showMoreInput && (
            <div className="stack gap-2">
              <input
                className="input"
                placeholder="Optional: Reference Instagram Reel URL"
                value={refUrl}
                onChange={(e) => setRefUrl(e.target.value)}
              />
              <textarea
                className="textarea"
                style={{ minHeight: 68 }}
                placeholder="Optional: Koi special instruction ya notes..."
                value={refNotes}
                onChange={(e) => setRefNotes(e.target.value)}
              />
            </div>
          )}

          <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => setShowMoreInput((v) => !v)}
            >
              {showMoreInput ? 'Hide optional details' : '+ Optional Reel link / notes'}
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              style={{ minHeight: 46, padding: '0 22px' }}
              disabled={running}
            >
              <Rocket size={16} />
              {running ? 'Team Kaam Kar Rahi Hai...' : 'Start Reel Pipe'}
            </button>
          </div>
        </form>

        {liveStepLabel && (
          <div className="card-compact" style={{ background: 'rgba(230,169,60,0.12)', color: '#fde68a', fontSize: '0.82rem', fontWeight: 600 }}>
            ⏳ {liveStepLabel}
          </div>
        )}
      </section>

      {/* ============================================================
          PIPE MIDDLE — Har Agent Ka Kaam Wide Rectangle Cards Mein!
         ============================================================ */}
      {activeProject && (
        <section className="stack gap-3">
          <div className="row-between" style={{ flexWrap: 'wrap', gap: 8 }}>
            <div>
              <h2 style={{ fontSize: '1.08rem' }}>Live Work Inside Pipe ({pct}%)</h2>
              <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                Kisi bhi card par tap karke uska poora kaam dekhein.
              </p>
            </div>
            {projects.length > 1 && (
              <select
                className="select"
                style={{ maxWidth: 230, minHeight: 36, fontSize: '0.78rem' }}
                value={activeProject.id}
                onChange={(e) => setSelectedProjectId(e.target.value)}
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code}: {p.title.slice(0, 22)}</option>
                ))}
              </select>
            )}
          </div>

          <div className="progress-track" style={{ height: 8 }}>
            <div className="progress-fill" style={{ width: `${pct}%` }} />
          </div>

          <div className="stack gap-2">
            {PIPE_CARDS.map((card) => {
              const st = activeProject.stageStatus[card.key];
              const meta = statusMeta(st);
              const vp = getAgentVoiceProfile(card.agentId);
              const isOpen = expandedStage === card.key;
              return (
                <div
                  key={card.key}
                  className="card card-compact stack gap-2"
                  style={{ borderColor: meta.border, padding: '12px 14px' }}
                >
                  <button
                    type="button"
                    className="row-between"
                    style={{ width: '100%', textAlign: 'left', gap: 10 }}
                    onClick={() => setExpandedStage(isOpen ? null : card.key)}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div className="row-wrap" style={{ gap: 6 }}>
                        <span className="mono" style={{ fontSize: '0.72rem', color: 'var(--accent)', fontWeight: 700 }}>
                          {card.num}
                        </span>
                        <strong style={{ fontSize: '0.92rem' }}>{card.agentName}</strong>
                        <span
                          style={{
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: 99,
                            background: vp.gender === 'female' ? 'rgba(244,114,182,0.16)' : 'rgba(34,211,238,0.16)',
                            color: vp.gender === 'female' ? '#f9a8d4' : '#67e8f9',
                          }}
                        >
                          {vp.gender === 'female' ? '♀' : '♂'}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>— {card.roleLabel}</span>
                      </div>
                    </div>
                    <div className="row gap-2" style={{ flexShrink: 0 }}>
                      <span className={`badge ${meta.cls}`} style={{ fontSize: '0.67rem' }}>{meta.label}</span>
                      {isOpen ? <ChevronUp size={16} color="var(--text-muted)" /> : <ChevronDown size={16} color="var(--text-muted)" />}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="stack gap-2" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10 }}>
                      {renderStageDetails(card.key)}
                      {card.key !== 'voice' && card.key !== 'editing' && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ alignSelf: 'flex-start' }}
                          onClick={() => runStageAction(activeProject.id, card.key)}
                        >
                          Re-run {card.agentName}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ============================================================
          PIPE END POINT — Ready Output & Owner Action
         ============================================================ */}
      {activeProject && (
        <section className="card stack gap-3" style={{ borderColor: 'rgba(34,197,94,0.35)' }}>
          <div>
            <span className="badge badge-success" style={{ marginBottom: 4 }}>END POINT · READY OUTPUT</span>
            <h2 style={{ fontSize: '1.15rem' }}>{activeProject.code} — {activeProject.title}</h2>
          </div>

          {coverAsset && (
            <AssetPreview asset={coverAsset} style={{ width: '100%', maxHeight: 240, borderRadius: 12 }} />
          )}

          <div className="row-wrap" style={{ fontSize: '0.76rem' }}>
            <span className="badge badge-neutral">{activeProject.scenes.length} Scenes</span>
            <span className="badge badge-neutral">{activeProject.scenes.filter((s) => !!s.mediaAssetId).length} Visuals Ready</span>
            <span className="badge badge-neutral">{activeProject.scenes.filter((s) => !!s.voiceAssetId).length} Voice Clips</span>
            <span className={`badge ${activeProject.finalVideoRendered ? 'badge-success' : 'badge-warning'}`}>
              {activeProject.finalVideoRendered ? 'Video Rendered' : 'Record Voice & Render'}
            </span>
          </div>

          <div className="row-wrap">
            <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'studio' })}>
              <Mic size={14} /> Record My Voice
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate({ name: 'editor', projectId: activeProject.id })}>
              <Film size={14} /> Open Video Editor
            </button>
            <button
              className="btn btn-secondary btn-sm"
              onClick={async () => {
                const txt = `${activeProject.publishing.caption}\n\n${activeProject.publishing.hashtags.join(' ')}`;
                try {
                  await navigator.clipboard.writeText(txt);
                  toast('Caption & hashtags copied!', 'success');
                } catch {
                  toast('Open Publishing Kit to copy manually.', 'info');
                }
              }}
            >
              <Copy size={14} /> Copy Caption
            </button>
            <button className="btn btn-secondary btn-sm" onClick={() => navigate({ name: 'publishing', projectId: activeProject.id })}>
              <Send size={14} /> Publishing Kit
            </button>
          </div>
        </section>
      )}

      {/* Subtle Quick Row for Team & Advanced Tools */}
      <section className="row-wrap" style={{ justifyContent: 'space-between', paddingBottom: 8 }}>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate({ name: 'war_room' })}>
          <Users size={14} /> Group Chat
        </button>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate({ name: 'tasks' })}>
          Open Tasks ({openTasksCount})
        </button>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate({ name: 'projects' })}>
          All Projects ({projects.length})
        </button>
      </section>

      {callOpen && (
        <TeamCallOverlay
          projectId={activeProject?.id ?? null}
          selectedAgentIds={agents.filter((a) => a.enabled).map((a) => a.id)}
          onClose={() => setCallOpen(false)}
          onOpenRealAISetup={() => setAiSetupOpen(true)}
        />
      )}

      {aiSetupOpen && <RealAISetupModal onClose={() => setAiSetupOpen(false)} />}
    </div>
  );
};
