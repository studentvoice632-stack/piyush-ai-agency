import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileText,
  Film,
  Mic,
  Music,
  Pause,
  Play,
  Sparkles,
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
    generateAllMissingSlides,
    saveRenderedFinalVideo,
    navigate,
    toast,
  } = useAgency();

  const [selectedProjectId, setSelectedProjectId] = useState(route.projectId ?? projects[0]?.id ?? '');
  const project = projects.find((p) => p.id === selectedProjectId) ?? projects[0];

  const [playing, setPlaying] = useState(false);
  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [includeMusicBed, setIncludeMusicBed] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [generatingVisuals, setGeneratingVisuals] = useState(false);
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
      if (audioRef.current) {
        audioRef.current.pause();
      }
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
        <h3>Abhi edit karne ke liye koi project nahi hai</h3>
        <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'dashboard' })}>
          Home Pipe Par Naya Reel Banao
        </button>
      </div>
    );
  }

  const totalSec = project.scenes.reduce((a, s) => a + s.durationSec, 0);
  const visualsCount = project.scenes.filter((s) => !!s.mediaAssetId).length;
  const voiceCount = project.scenes.filter((s) => !!s.voiceAssetId).length;
  const missingVisuals = project.scenes.length - visualsCount;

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

  const handleAutoSlides = async () => {
    setGeneratingVisuals(true);
    try {
      await generateAllMissingSlides(project.id);
    } finally {
      setGeneratingVisuals(false);
    }
  };

  const handleRenderHD = async () => {
    if (project.scenes.length === 0) {
      toast('Pehle Blueprint mein scenes banao.', 'warning');
      return;
    }
    setPlaying(false);
    setRendering(true);
    setRenderPct(0);
    setRenderLabel('HD Cinema Canvas + Audio Engine tayar ho raha hai...');
    try {
      const blob = await renderStoryboardWebM(project, assets, {
        includeMusicBed,
        onProgress: (pct, lbl) => {
          setRenderPct(pct);
          setRenderLabel(lbl);
        },
      });
      await saveRenderedFinalVideo(project.id, blob);
      toast(`Dhamakedar HD 9:16 Video ready! (${voiceCount} voice + ${includeMusicBed ? 'Cinema Beat' : 'No Music'})`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Browser rendering failed.', 'error');
    } finally {
      setRendering(false);
    }
  };

  const overallPreviewPct = project.scenes.length > 0 ? ((activeSceneIdx + 1) / project.scenes.length) * 100 : 0;

  return (
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="badge badge-accent" style={{ marginBottom: 6 }}>CINEMA VIDEO STUDIO · 720×1280 HD</span>
          <h1>Video Editor (Voice + Music + Motion)</h1>
          <p className="page-subtitle">
            Asli voiceover audio, copyright-free cinema background beat, smooth Ken Burns motion, transitions, aur viral animated captions ek saath render karein!
          </p>
        </div>
      </div>

      <div className="card row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
        <div className="field" style={{ flex: 1, minWidth: 210 }}>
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
          <span className={`badge ${visualsCount === project.scenes.length && project.scenes.length > 0 ? 'badge-success' : 'badge-warning'}`}>
            Visuals {visualsCount}/{project.scenes.length}
          </span>
          <span className={`badge ${voiceCount > 0 ? 'badge-success' : 'badge-info'}`}>
            Voice {voiceCount}/{project.scenes.length}
          </span>
        </div>
      </div>

      {project.scenes.length === 0 ? (
        <div className="empty-state">
          <p>Is project mein abhi scenes nahi hain. Home Pipe run karke scenes ready karo.</p>
          <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'dashboard' })}>
            Home Pipe Kholo
          </button>
        </div>
      ) : (
        <div className="grid-2" style={{ alignItems: 'start' }}>
          {/* 9:16 Cinema Preview & Render Panel */}
          <div className="card stack gap-3" style={{ alignItems: 'center', borderColor: 'var(--accent-border)' }}>
            <div className="reel-stage" style={{ position: 'relative', overflow: 'hidden' }}>
              {/* Top Retention Bar */}
              <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 4, background: 'rgba(255,255,255,0.18)', zIndex: 5 }}>
                <div style={{ width: `${overallPreviewPct}%`, height: '100%', background: 'linear-gradient(90deg, #f59e0b, #fbbf24, #22d3ee)', transition: 'width 260ms ease' }} />
              </div>

              {mediaUrl && activeMedia?.mimeType.startsWith('image/') && (
                <img
                  src={mediaUrl}
                  alt=""
                  className={playing ? 'ken-burns-active' : ''}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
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

              <div style={{ position: 'absolute', top: 14, left: 14, right: 14, display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'rgba(255,255,255,0.9)', zIndex: 4 }}>
                <span className="mono">{project.code}</span>
                <span className="mono">S{activeScene?.sceneNumber}/{project.scenes.length} · {activeScene?.durationSec}s</span>
              </div>

              {activeScene?.caption && (
                <div
                  className="reel-stage-caption"
                  style={{
                    background: 'rgba(5, 7, 13, 0.86)',
                    border: '1.5px solid rgba(251,191,36,0.5)',
                    color: '#fbbf24',
                    textShadow: '0 0 12px rgba(251,191,36,0.45)',
                    zIndex: 4,
                  }}
                >
                  {activeScene.caption.toUpperCase()}
                </div>
              )}
            </div>

            {voiceUrl && <audio ref={audioRef} src={voiceUrl} controls style={{ width: '100%', maxWidth: 290, height: 38 }} />}

            <div className="row-wrap" style={{ justifyContent: 'center' }}>
              <button className="btn btn-primary btn-sm" onClick={() => setPlaying((p) => !p)}>
                {playing ? <Pause size={15} /> : <Play size={15} />}
                {playing ? 'Pause' : 'Play Synced Preview'}
              </button>
              <button className="btn btn-secondary btn-sm" onClick={() => navigate({ name: 'studio' })}>
                <Mic size={14} /> Record Voice ({voiceCount})
              </button>
              {missingVisuals > 0 && (
                <button className="btn btn-secondary btn-sm" onClick={handleAutoSlides} disabled={generatingVisuals}>
                  <Sparkles size={14} /> {generatingVisuals ? 'Making...' : `Fix ${missingVisuals} Visuals`}
                </button>
              )}
            </div>

            {/* Music Bed Toggle */}
            <label
              className="card-compact row-between"
              style={{ width: '100%', cursor: 'pointer', background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}
            >
              <span className="row gap-2" style={{ fontSize: '0.82rem' }}>
                <Music size={15} color="var(--info)" />
                <span><strong>Cinema Background Beat</strong> (Free, No Copyright)</span>
              </span>
              <input
                type="checkbox"
                checked={includeMusicBed}
                onChange={(e) => setIncludeMusicBed(e.target.checked)}
              />
            </label>

            {/* Primary HD Render Button */}
            <div className="stack gap-2" style={{ width: '100%' }}>
              <button
                className="btn btn-success"
                style={{ width: '100%', minHeight: 48, fontSize: '0.9rem' }}
                disabled={!webmSupported || rendering}
                onClick={handleRenderHD}
              >
                <Video size={17} />
                {rendering ? `Rendering HD ${renderPct}%...` : 'Render HD 9:16 Video (Voice + Beat)'}
              </button>
              {rendering && (
                <div className="stack gap-1">
                  <div className="progress-track" style={{ height: 8 }}>
                    <div className="progress-fill" style={{ width: `${renderPct}%`, background: 'linear-gradient(90deg, #22c55e, #22d3ee)' }} />
                  </div>
                  <p style={{ fontSize: '0.72rem', color: 'var(--info)', textAlign: 'center' }}>{renderLabel}</p>
                </div>
              )}
              <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                {voiceCount === 0
                  ? 'Tip: Pehle "Record Voice" se apni awaaz save karo — bina awaaz ke sirf Music Beat + Motion + Captions render honge.'
                  : `${voiceCount} voice clip(s) automatic sync ho kar video mein mix honge!`}
              </p>
            </div>

            <div className="row-wrap" style={{ justifyContent: 'center' }}>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  const srt = generateSrtCaptions(project);
                  triggerDownload(`${project.code}-captions.srt`, srt, 'text/plain;charset=utf-8');
                  toast('.SRT caption file downloaded!', 'success');
                }}
              >
                <Subtitles size={14} /> Download .SRT
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  const md = generateEditingPackageMarkdown(project);
                  triggerDownload(`${project.code}-edit-package.md`, md, 'text/markdown;charset=utf-8');
                  toast('CapCut / VN Edit Package downloaded!', 'success');
                }}
              >
                <FileText size={14} /> Edit Sheet
              </button>
            </div>

            {renderedAsset && (
              <div className="card-compact stack gap-2" style={{ width: '100%', background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.38)' }}>
                <div className="row-between">
                  <strong style={{ fontSize: '0.84rem', color: '#86efac' }}>✅ Ready HD Reel Video!</strong>
                  <button className="btn btn-primary btn-sm" onClick={() => triggerDownload(renderedAsset.name, renderedAsset.blob, renderedAsset.mimeType)}>
                    <Download size={13} /> Save Video
                  </button>
                </div>
                <AssetPreview asset={renderedAsset} style={{ width: '100%', maxHeight: 240, borderRadius: 10 }} />
              </div>
            )}
          </div>

          {/* Scene-by-Scene Timeline Editor */}
          <div className="stack gap-3">
            <h3>Scene-by-Scene Timeline ({project.scenes.length})</h3>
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
                          {hasVoice ? 'Voice OK' : 'Voice Baaki'}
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

                  <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.4 }}>
                    <strong style={{ color: 'var(--info)' }}>Bolna hai:</strong> {scn.dialogue}
                  </p>

                  <div className="grid-2" onClick={(e) => e.stopPropagation()}>
                    <div className="field">
                      <label className="field-label">On-Screen Caption</label>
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
                          min={2}
                          max={60}
                          style={{ minHeight: 36, fontSize: '0.82rem' }}
                          value={scn.durationSec}
                          onChange={(e) =>
                            updateProjectScenes(
                              project.id,
                              project.scenes.map((s) => (s.id === scn.id ? { ...s, durationSec: Math.max(2, Number(e.target.value) || 2) } : s))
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
                          <option value="zoom">Zoom</option>
                          <option value="fade">Fade</option>
                          <option value="slide">Slide</option>
                          <option value="cut">Flash Cut</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <label className="btn btn-secondary btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }} onClick={(e) => e.stopPropagation()}>
                    <Upload size={13} /> {hasMedia ? 'Replace Photo / Clip' : 'Upload Photo / Clip'}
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
