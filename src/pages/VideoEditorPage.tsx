import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileText,
  Film,
  Pause,
  Play,
  Subtitles,
  Upload,
  Video,
} from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import {
  canRenderWebMInBrowser,
  generateEditingPackageMarkdown,
  generateSrtCaptions,
  renderStoryboardWebM,
  triggerDownload,
} from '../services/mediaExport';
import { AssetPreview } from '../components/AssetPreview';

export const VideoEditorPage: React.FC = () => {
  const {
    route,
    projects,
    assets,
    updateProjectScenes,
    attachSceneMedia,
    saveRenderedFinalVideo,
    navigate,
    toast,
  } = useAgency();

  const [selectedProjectId, setSelectedProjectId] = useState(route.projectId ?? projects[0]?.id ?? '');
  const project = projects.find((p) => p.id === selectedProjectId) ?? projects[0];

  const [playing, setPlaying] = useState(false);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [rendering, setRendering] = useState(false);
  const [renderPct, setRenderPct] = useState(0);
  const [renderLabel, setRenderLabel] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const webmSupported = canRenderWebMInBrowser();
  const activeScene = project?.scenes[activeSceneIdx];
  const activeMedia = assets.find((a) => a.id === activeScene?.mediaAssetId);
  const activeVoice = assets.find((a) => a.id === activeScene?.voiceAssetId);
  const renderedAsset = assets.find((a) => a.id === project?.finalVideoAssetId);

  const [mediaUrl, setMediaUrl] = useState<string | null>(null);
  const [voiceUrl, setVoiceUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!activeMedia) {
      setMediaUrl(null);
      return;
    }
    const url = URL.createObjectURL(activeMedia.blob);
    setMediaUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [activeMedia]);

  useEffect(() => {
    if (!activeVoice) {
      setVoiceUrl(null);
      return;
    }
    const url = URL.createObjectURL(activeVoice.blob);
    setVoiceUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [activeVoice]);

  useEffect(() => {
    if (!playing || !project || project.scenes.length === 0) {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      return;
    }
    const durMs = Math.max(1, project.scenes[activeSceneIdx]?.durationSec ?? 4) * 1000;
    if (audioRef.current && voiceUrl) {
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => undefined);
    }
    timerRef.current = window.setTimeout(() => {
      if (activeSceneIdx + 1 < project.scenes.length) {
        setActiveSceneIdx((prev) => prev + 1);
      } else {
        setPlaying(false);
        setActiveSceneIdx(0);
      }
    }, durMs);
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, [playing, activeSceneIdx, project, voiceUrl]);

  if (!project) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon"><Film size={22} /></div>
        <h3>No project available to edit</h3>
        <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'inbox' })}>Create Reel Project</button>
      </div>
    );
  }

  const totalSec = project.scenes.reduce((a, s) => a + s.durationSec, 0);

  const moveScene = async (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= project.scenes.length) return;
    const copy = [...project.scenes];
    const tmp = copy[idx];
    copy[idx] = copy[nextIdx];
    copy[nextIdx] = tmp;
    const renumbered = copy.map((s, i) => ({ ...s, sceneNumber: i + 1 }));
    await updateProjectScenes(project.id, renumbered);
    setActiveSceneIdx(nextIdx);
  };

  const handleRenderWebM = async () => {
    if (project.scenes.length === 0) {
      toast('Add scenes in Blueprint before rendering.', 'warning');
      return;
    }
    setRendering(true);
    setRenderPct(0);
    setRenderLabel('Preparing canvas...');
    try {
      const blob = await renderStoryboardWebM(project, assets, (pct, lbl) => {
        setRenderPct(pct);
        setRenderLabel(lbl);
      });
      await saveRenderedFinalVideo(project.id, blob);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Browser rendering failed.', 'error');
    } finally {
      setRendering(false);
    }
  };

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Video Editing Workspace</h1>
          <p className="page-subtitle">
            Agent 08 — Preview synced scenes & captions, export .SRT + CapCut/VN package, or render a 9:16 WebM storyboard directly in your browser.
          </p>
        </div>
      </div>

      <div className="card row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div className="field" style={{ flex: 1, minWidth: 220 }}>
          <label className="field-label">Active Project</label>
          <select
            className="select"
            value={project.id}
            onChange={(e) => {
              setPlaying(false);
              setActiveSceneIdx(0);
              setSelectedProjectId(e.target.value);
            }}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
            ))}
          </select>
        </div>
        <div className="row-wrap">
          <span className="mono badge badge-neutral">{project.scenes.length} scenes · {totalSec}s</span>
          <span className={`badge ${project.finalVideoRendered ? 'badge-success' : 'badge-warning'}`}>
            {project.finalVideoRendered ? 'Rendered WebM Saved' : 'Not Rendered Yet'}
          </span>
        </div>
      </div>

      {project.scenes.length === 0 ? (
        <div className="empty-state">
          <p>No scenes exist yet. Generate a scene blueprint inside the Project Workspace first.</p>
          <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'project_detail', projectId: project.id })}>
            Open Project Workspace
          </button>
        </div>
      ) : (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {/* 9:16 Preview Stage */}
          <div className="card stack gap-3" style={{ alignItems: 'center' }}>
            <div className="reel-stage">
              {mediaUrl && activeMedia?.mimeType.startsWith('image/') && (
                <img src={mediaUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              )}
              {mediaUrl && activeMedia?.mimeType.startsWith('video/') && (
                <video src={mediaUrl} autoPlay={playing} muted loop playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              )}
              {!mediaUrl && activeScene && (
                <div style={{ padding: 22, textAlign: 'center' }}>
                  <span className="mono badge badge-accent" style={{ marginBottom: 10 }}>SCENE {activeScene.sceneNumber}</span>
                  <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>{activeScene.dialogue}</p>
                </div>
              )}
              <div style={{ position: 'absolute', top: 14, left: 14, right: 14, display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'rgba(255,255,255,0.85)' }}>
                <span className="mono">{project.code}</span>
                <span className="mono">S{activeScene?.sceneNumber}/{project.scenes.length} · {activeScene?.durationSec}s</span>
              </div>
              {activeScene?.caption && <div className="reel-stage-caption">{activeScene.caption}</div>}
            </div>

            {voiceUrl && <audio ref={audioRef} src={voiceUrl} controls style={{ width: '100%', maxWidth: 290, height: 38 }} />}

            <div className="row-wrap" style={{ justifyContent: 'center' }}>
              <button
                className="btn btn-primary btn-sm"
                onClick={() => setPlaying((p) => !p)}
              >
                {playing ? <Pause size={15} /> : <Play size={15} />}
                {playing ? 'Pause Preview' : 'Play Synced Preview'}
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const srt = generateSrtCaptions(project);
                  triggerDownload(`${project.code}-captions.srt`, srt, 'text/plain;charset=utf-8');
                  toast('Downloaded .SRT caption file.', 'success');
                }}
              >
                <Subtitles size={14} /> .SRT
              </button>
              <button
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  const md = generateEditingPackageMarkdown(project);
                  triggerDownload(`${project.code}-edit-package.md`, md, 'text/markdown;charset=utf-8');
                  toast('Downloaded full editing package for CapCut / VN.', 'success');
                }}
              >
                <FileText size={14} /> Edit Package
              </button>
            </div>

            <div className="stack gap-2" style={{ width: '100%' }}>
              <button
                className="btn btn-success btn-sm"
                style={{ width: '100%' }}
                disabled={!webmSupported || rendering}
                onClick={handleRenderWebM}
              >
                <Video size={15} />
                {rendering ? `Rendering ${renderPct}% — ${renderLabel}` : 'Render 9:16 Storyboard WebM in Browser'}
              </button>
              {rendering && (
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${renderPct}%`, background: 'var(--success)' }} />
                </div>
              )}
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                Note: In-browser WebM renders visual stills + timed captions cleanly without audio muxing. For full final MP4 with voiceover + music on Android, import your saved voice clips + .SRT + Edit Package into free CapCut or VN Video Editor.
              </p>
            </div>

            {renderedAsset && (
              <div className="card-compact stack gap-2" style={{ width: '100%', background: 'var(--bg-elevated)' }}>
                <div className="row-between">
                  <strong style={{ fontSize: '0.8rem' }}>Latest Rendered WebM</strong>
                  <button className="btn btn-ghost btn-sm" onClick={() => triggerDownload(renderedAsset.name, renderedAsset.blob, renderedAsset.mimeType)}>
                    <Download size={13} /> Save
                  </button>
                </div>
                <AssetPreview asset={renderedAsset} style={{ width: '100%', maxHeight: 200, borderRadius: 8 }} />
              </div>
            )}
          </div>

          {/* Scene Timeline Editor */}
          <div className="stack gap-3">
            <h3>Scene Timeline ({project.scenes.length})</h3>
            {project.scenes.map((scn, idx) => {
              const hasMedia = !!scn.mediaAssetId;
              const hasVoice = !!scn.voiceAssetId;
              return (
                <div
                  key={scn.id}
                  className="card card-compact stack gap-2"
                  style={{
                    borderColor: idx === activeSceneIdx ? 'var(--accent)' : 'var(--border-subtle)',
                    cursor: 'pointer',
                  }}
                  onClick={() => setActiveSceneIdx(idx)}
                >
                  <div className="row-between">
                    <div className="row gap-2">
                      <span className="mono badge badge-accent">#{scn.sceneNumber}</span>
                      <span className={`badge ${hasMedia ? 'badge-success' : 'badge-danger'}`}>
                        {hasMedia ? 'Visual OK' : 'No Visual'}
                      </span>
                      {scn.piyushVoiceRequired && (
                        <span className={`badge ${hasVoice ? 'badge-success' : 'badge-warning'}`}>
                          {hasVoice ? 'Voice OK' : 'No Voice'}
                        </span>
                      )}
                    </div>
                    <div className="row" style={{ gap: 2 }} onClick={(e) => e.stopPropagation()}>
                      <button className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => moveScene(idx, -1)} disabled={idx === 0} aria-label="Move scene up">
                        <ArrowUp size={13} />
                      </button>
                      <button className="btn-icon" style={{ width: 28, height: 28 }} onClick={() => moveScene(idx, 1)} disabled={idx === project.scenes.length - 1} aria-label="Move scene down">
                        <ArrowDown size={13} />
                      </button>
                    </div>
                  </div>

                  <div className="grid-2" onClick={(e) => e.stopPropagation()}>
                    <div className="field">
                      <label className="field-label">Caption Overlay</label>
                      <input
                        className="input"
                        style={{ minHeight: 36, fontSize: '0.82rem' }}
                        value={scn.caption}
                        onChange={(e) =>
                          updateProjectScenes(
                            project.id,
                            project.scenes.map((s) => (s.id === scn.id ? { ...s, caption: e.target.value } : s))
                          )
                        }
                      />
                    </div>
                    <div className="row gap-2">
                      <div className="field" style={{ flex: 1 }}>
                        <label className="field-label">Sec</label>
                        <input
                          className="input mono"
                          type="number"
                          min={1}
                          max={60}
                          style={{ minHeight: 36, fontSize: '0.82rem' }}
                          value={scn.durationSec}
                          onChange={(e) =>
                            updateProjectScenes(
                              project.id,
                              project.scenes.map((s) => (s.id === scn.id ? { ...s, durationSec: Math.max(1, Number(e.target.value) || 1) } : s))
                            )
                          }
                        />
                      </div>
                      <div className="field" style={{ flex: 1 }}>
                        <label className="field-label">Transition</label>
                        <select
                          className="select"
                          style={{ minHeight: 36, fontSize: '0.8rem', padding: '4px 8px' }}
                          value={scn.transition}
                          onChange={(e) =>
                            updateProjectScenes(
                              project.id,
                              project.scenes.map((s) => (s.id === scn.id ? { ...s, transition: e.target.value as typeof s.transition } : s))
                            )
                          }
                        >
                          <option value="cut">Cut</option>
                          <option value="fade">Fade</option>
                          <option value="zoom">Zoom</option>
                          <option value="slide">Slide</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <label className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }} onClick={(e) => e.stopPropagation()}>
                    <Upload size={13} /> {hasMedia ? 'Replace Media' : 'Attach Scene Media'}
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
    </div>
  );
};
