import React, { useState } from 'react';
import { CheckCircle2, Film, Mic, Upload } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { AudioRecorder } from '../components/AudioRecorder';
import { AssetPreview } from '../components/AssetPreview';

function getDeliveryTip(sceneNumber: number, total: number): string {
  if (sceneNumber === 1) return 'HOOK — Full energy se bolo, pehle 2 second mein dhyan khicho!';
  if (sceneNumber === total) return 'ENDING / CTA — Confident smile ke saath clear call-to-action bolo.';
  return 'BODY — Saaf aur medium speed mein bolo, pause natural rakho.';
}

export const RecordingStudioPage: React.FC = () => {
  const { projects, assets, saveSceneVoiceRecording, uploadAsset, updateProject, navigate } = useAgency();
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id ?? '');

  const project = projects.find((p) => p.id === selectedProjectId) ?? projects[0];
  const voiceScenes = project ? project.scenes.filter((s) => s.piyushVoiceRequired) : [];
  const doneCount = voiceScenes.filter((s) => !!s.voiceAssetId).length;
  const pct = voiceScenes.length > 0 ? Math.round((doneCount / voiceScenes.length) * 100) : 0;

  const handleAudioFileUpload = async (projectId: string, sceneId: string, file: File) => {
    const asset = await uploadAsset({
      file,
      name: file.name,
      mimeType: file.type,
      projectId,
      sceneId,
      category: 'voice_recording',
      source: 'uploaded',
    });
    await updateProject(projectId, (p) => ({
      ...p,
      scenes: p.scenes.map((s) => (s.id === sceneId ? { ...s, voiceAssetId: asset.id, voiceStatus: 'recorded' } : s)),
    }));
  };

  return (
    <div className="stack gap-4 fade-in" style={{ maxWidth: 760, margin: '0 auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <span className="badge badge-accent" style={{ marginBottom: 6 }}>TELEPROMPTER STUDIO · VOICE COORDINATOR</span>
          <h1>Aapko Kya Bolna Hai (Saaf Recording Sheet)</h1>
          <p className="page-subtitle">
            Har scene mein bada font mein exact line likhi hai. Bas neeche Start dabao aur padh lo — aapki awaaz automatic Video Editor mein sync ho jaayegi!
          </p>
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Mic size={22} /></div>
          <h3>Abhi recording ke liye koi project nahi hai</h3>
          <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'dashboard' })}>Home Pipe Par Naya Reel Banao</button>
        </div>
      ) : (
        <>
          <div className="card stack gap-3" style={{ borderColor: pct === 100 ? 'rgba(34,197,94,0.45)' : 'var(--accent-border)' }}>
            <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
              <div className="field" style={{ flex: 1, minWidth: 200 }}>
                <label className="field-label">Project Chuno</label>
                <select className="select" value={project?.id ?? ''} onChange={(e) => setSelectedProjectId(e.target.value)}>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
                  ))}
                </select>
              </div>
              <div className="badge badge-accent" style={{ fontSize: '0.82rem', padding: '8px 14px' }}>
                <CheckCircle2 size={14} /> {doneCount} / {voiceScenes.length} Ready ({pct}%)
              </div>
            </div>

            <div className="progress-track" style={{ height: 8 }}>
              <div className="progress-fill" style={{ width: `${pct}%`, background: pct === 100 ? 'var(--success)' : undefined }} />
            </div>

            {doneCount > 0 && project && (
              <button
                type="button"
                className="btn btn-success btn-sm"
                style={{ alignSelf: 'flex-start' }}
                onClick={() => navigate({ name: 'editor', projectId: project.id })}
              >
                <Film size={15} /> Next: Video Editor Mein HD Video Banao →
              </button>
            )}
          </div>

          {voiceScenes.length === 0 ? (
            <div className="empty-state">
              <p>Is project ke scenes abhi nahi bane hain. Home Pipe chalao.</p>
              <button className="btn btn-secondary btn-sm" onClick={() => navigate({ name: 'dashboard' })}>
                Home Pipe Kholo
              </button>
            </div>
          ) : (
            <div className="stack gap-4">
              {voiceScenes.map((scn) => {
                const clip = assets.find((a) => a.id === scn.voiceAssetId);
                return (
                  <div
                    key={scn.id}
                    className="card stack gap-3"
                    style={{
                      borderColor: clip ? 'rgba(34,197,94,0.4)' : 'rgba(251,191,36,0.35)',
                    }}
                  >
                    <div className="row-between" style={{ flexWrap: 'wrap', gap: 6 }}>
                      <div className="row gap-2">
                        <span className="mono badge badge-accent">SCENE {scn.sceneNumber} / {project.scenes.length}</span>
                        <span className="mono badge badge-info">~{scn.durationSec}s</span>
                      </div>
                      <span className={`badge ${clip ? 'badge-success' : 'badge-warning'}`}>
                        {clip ? '✅ RECORDED' : '🎙 RECORD KARNA HAI'}
                      </span>
                    </div>

                    {/* Crystal-Clear Teleprompter Read-Aloud Card */}
                    <div
                      style={{
                        background: 'linear-gradient(145deg, rgba(251,191,36,0.09), rgba(14,17,26,0.98))',
                        padding: '16px 16px',
                        borderRadius: 14,
                        borderLeft: '4px solid #fbbf24',
                        borderTop: '1px solid rgba(251,191,36,0.22)',
                      }}
                    >
                      <div style={{ fontSize: '0.7rem', color: '#fbbf24', fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 8 }}>
                        AAPKO YE BOLNA HAI (READ ALOUD):
                      </div>
                      <p style={{ fontSize: '1.14rem', fontWeight: 700, color: '#ffffff', lineHeight: 1.55 }}>
                        “{scn.dialogue}”
                      </p>
                    </div>

                    <div className="row-between" style={{ flexWrap: 'wrap', gap: 6, fontSize: '0.76rem' }}>
                      <span style={{ color: 'var(--info)' }}>
                        💡 <strong>Tip:</strong> {getDeliveryTip(scn.sceneNumber, project.scenes.length)}
                      </span>
                      {scn.caption && (
                        <span style={{ color: 'var(--text-muted)' }}>
                          Screen Caption: <strong style={{ color: 'var(--text-primary)' }}>{scn.caption}</strong>
                        </span>
                      )}
                    </div>

                    {clip && (
                      <div className="stack gap-2">
                        <span className="field-label" style={{ color: '#86efac' }}>Saved Voice ({clip.name})</span>
                        <AssetPreview asset={clip} />
                      </div>
                    )}

                    <AudioRecorder
                      submitLabel={clip ? 'Save Retake' : 'Save My Voice'}
                      onSubmit={(blob, dur) => saveSceneVoiceRecording(project.id, scn.id, blob, dur)}
                    />

                    <label className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>
                      <Upload size={13} /> Ya gallery se audio file upload karo
                      <input
                        type="file"
                        accept="audio/*"
                        hidden
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) handleAudioFileUpload(project.id, scn.id, f);
                        }}
                      />
                    </label>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
