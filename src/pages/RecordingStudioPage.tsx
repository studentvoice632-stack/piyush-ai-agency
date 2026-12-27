import React, { useState } from 'react';
import { Mic, CheckCircle2, Upload } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { AudioRecorder } from '../components/AudioRecorder';
import { AssetPreview } from '../components/AssetPreview';

export const RecordingStudioPage: React.FC = () => {
  const { projects, assets, saveSceneVoiceRecording, uploadAsset, updateProject, navigate } = useAgency();
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id ?? '');

  const project = projects.find((p) => p.id === selectedProjectId) ?? projects[0];
  const voiceScenes = project ? project.scenes.filter((s) => s.piyushVoiceRequired) : [];
  const doneCount = voiceScenes.filter((s) => !!s.voiceAssetId).length;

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
    <div className="stack gap-4 fade-in">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Voice Recording Studio</h1>
          <p className="page-subtitle">
            Agent 07 — Voice Coordinator. Record crisp voiceovers straight from your phone. Mic permission is requested only when you tap Start.
          </p>
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state-icon"><Mic size={22} /></div>
          <h3>No projects ready for recording</h3>
          <button className="btn btn-primary btn-sm" onClick={() => navigate({ name: 'inbox' })}>Create Reel Project</button>
        </div>
      ) : (
        <>
          <div className="card row-between" style={{ flexWrap: 'wrap', gap: 12 }}>
            <div className="field" style={{ flex: 1, minWidth: 220 }}>
              <label className="field-label">Select Project</label>
              <select className="select" value={project?.id ?? ''} onChange={(e) => setSelectedProjectId(e.target.value)}>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.code} — {p.title}</option>
                ))}
              </select>
            </div>
            <div className="badge badge-accent" style={{ fontSize: '0.8rem', padding: '8px 14px' }}>
              <CheckCircle2 size={14} /> {doneCount} / {voiceScenes.length} recorded
            </div>
          </div>

          {voiceScenes.length === 0 ? (
            <div className="empty-state">
              <p>No voiceover scenes generated yet for this project.</p>
              <button className="btn btn-secondary btn-sm" onClick={() => navigate({ name: 'project_detail', projectId: project?.id })}>
                Open Project Blueprint
              </button>
            </div>
          ) : (
            <div className="stack gap-3">
              {voiceScenes.map((scn) => {
                const clip = assets.find((a) => a.id === scn.voiceAssetId);
                return (
                  <div key={scn.id} className="card stack gap-3">
                    <div className="row-between">
                      <div className="row gap-2">
                        <span className="mono badge badge-accent">SCENE {scn.sceneNumber}</span>
                        <span className="mono badge badge-neutral">Target: {scn.durationSec}s</span>
                      </div>
                      <span className={`badge ${clip ? 'badge-success' : 'badge-warning'}`}>
                        {clip ? 'Saved & Ready' : 'Recording Needed'}
                      </span>
                    </div>

                    <div style={{ background: 'var(--bg-elevated)', padding: 14, borderRadius: 12, borderLeft: '3px solid #F472B6' }}>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
                        Read Aloud Script
                      </div>
                      <p style={{ fontSize: '0.96rem', fontWeight: 500, lineHeight: 1.5 }}>{scn.dialogue}</p>
                    </div>

                    {clip && (
                      <div className="stack gap-2">
                        <span className="field-label">Saved Take ({clip.name})</span>
                        <AssetPreview asset={clip} />
                      </div>
                    )}

                    <AudioRecorder
                      submitLabel={clip ? 'Save Retake' : 'Submit Recording'}
                      onSubmit={(blob, dur) => saveSceneVoiceRecording(project.id, scn.id, blob, dur)}
                    />

                    <label className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start', cursor: 'pointer' }}>
                      <Upload size={13} /> Or upload audio file instead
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
