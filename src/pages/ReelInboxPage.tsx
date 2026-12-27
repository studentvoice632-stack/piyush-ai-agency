import React, { useState } from 'react';
import { AlertCircle, Link2, Paperclip, Send, Upload, X } from 'lucide-react';
import { useAgency } from '../store/AgencyContext';
import { AudioRecorder } from '../components/AudioRecorder';

export const ReelInboxPage: React.FC = () => {
  const { settings, createReelProject, navigate, toast } = useAgency();
  const [title, setTitle] = useState('');
  const [goal, setGoal] = useState('');
  const [niche, setNiche] = useState(settings.defaultNiche);
  const [referenceUrl, setReferenceUrl] = useState('');
  const [referenceNotes, setReferenceNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [voiceBlob, setVoiceBlob] = useState<Blob | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(e.target.files ?? []);
    setFiles((prev) => [...prev, ...picked]);
  };

  const removeFile = (idx: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() && !referenceUrl.trim() && files.length === 0) {
      toast('Add a project title, Reel URL, or reference file.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const proj = await createReelProject({
        title: title.trim() || 'New Instagram Reel Project',
        goal: goal.trim() || 'High retention & practical value',
        niche,
        referenceUrl,
        referenceNotes,
        referenceFiles: files,
        voiceInstructionBlob: voiceBlob,
      });
      setTitle('');
      setGoal('');
      setReferenceUrl('');
      setReferenceNotes('');
      setFiles([]);
      setVoiceBlob(null);
      navigate({ name: 'project_detail', projectId: proj.id });
    } finally {
      setSubmitting(false);
    }
  };

  const hasBareUrl = referenceUrl.trim().length > 0 && files.length === 0 && referenceNotes.trim().length === 0;

  return (
    <div className="stack gap-4 fade-in" style={{ maxWidth: 760, margin: '0 auto' }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1>Reel Inbox</h1>
          <p className="page-subtitle">
            Submit a Reel link, screenshots, video, notes, or a voice brief. Submitting creates a project and automatically assigns research to Agent 01.
          </p>
        </div>
      </div>

      <form className="card stack gap-4" onSubmit={handleSubmit}>
        <div className="field">
          <label className="field-label" htmlFor="in-title">Project Title / Working Idea *</label>
          <input
            id="in-title"
            className="input"
            placeholder="e.g., 5 Free Study Apps for College Students"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>

        <div className="grid-2">
          <div className="field">
            <label className="field-label" htmlFor="in-goal">Content Goal</label>
            <input
              id="in-goal"
              className="input"
              placeholder="e.g., Saves, Shares, Authority"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="in-niche">Niche</label>
            <input
              id="in-niche"
              className="input"
              value={niche}
              onChange={(e) => setNiche(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label className="field-label" htmlFor="in-url">
            <span className="row gap-2"><Link2 size={14} /> Instagram Reel Reference URL (optional)</span>
          </label>
          <input
            id="in-url"
            className="input"
            type="url"
            placeholder="https://www.instagram.com/reel/..."
            value={referenceUrl}
            onChange={(e) => setReferenceUrl(e.target.value)}
          />
          {hasBareUrl && (
            <div className="row gap-2" style={{ marginTop: 4, padding: '8px 10px', borderRadius: 10, background: 'var(--warning-soft)', color: '#fde68a', fontSize: '0.76rem' }}>
              <AlertCircle size={15} style={{ flexShrink: 0 }} />
              <span>
                Note: Zero-budget browser apps cannot scrape external Instagram Reel videos directly. Add screenshots, upload the video, or paste notes/transcript below for an accurate research report.
              </span>
            </div>
          )}
        </div>

        <div className="field">
          <label className="field-label" htmlFor="in-notes">Reference Notes / Transcript / Hook Description</label>
          <textarea
            id="in-notes"
            className="textarea"
            placeholder="Describe what happens in the first 3 seconds, pacing, captions, editing style, or paste a transcript..."
            value={referenceNotes}
            onChange={(e) => setReferenceNotes(e.target.value)}
          />
        </div>

        <div className="field">
          <label className="field-label">Upload Reference Video or Screenshots</label>
          <label
            className="btn btn-secondary"
            style={{ width: '100%', cursor: 'pointer', borderStyle: 'dashed' }}
          >
            <Upload size={16} />
            Choose Images / Video Files (Stored Locally)
            <input
              type="file"
              accept="image/*,video/*,text/plain"
              multiple
              hidden
              onChange={handleFilePick}
            />
          </label>
          {files.length > 0 && (
            <div className="row-wrap" style={{ marginTop: 6 }}>
              {files.map((f, idx) => (
                <span key={`${f.name}-${idx}`} className="badge badge-neutral" style={{ gap: 6, padding: '5px 10px' }}>
                  <Paperclip size={12} /> {f.name}
                  <button type="button" onClick={() => removeFile(idx)} aria-label={`Remove ${f.name}`}>
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <label className="field-label">Voice Instruction (Optional)</label>
          <AudioRecorder
            compact
            submitLabel={voiceBlob ? 'Replace Voice Brief' : 'Attach Voice Brief'}
            onSubmit={(blob) => {
              setVoiceBlob(blob);
              toast('Voice instruction attached to new Reel submission.', 'success');
            }}
          />
          {voiceBlob && (
            <span className="badge badge-success" style={{ alignSelf: 'flex-start', marginTop: 4 }}>
              Voice brief attached ({(voiceBlob.size / 1024).toFixed(1)} KB)
            </span>
          )}
        </div>

        <div className="card-compact" style={{ background: 'var(--bg-elevated)', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
          <strong>Automated Pipeline Triggered on Submit:</strong>
          <div style={{ marginTop: 4 }}>
            1. Create Project → 2. Save Reference Locally → 3. Assign Research to Agent 01 → 4. Pass to Strategist → 5. QA Script → 6. Blueprint, Assets, Voice & Editor.
          </div>
        </div>

        <button type="submit" className="btn btn-primary" style={{ minHeight: 48 }} disabled={submitting}>
          <Send size={16} />
          {submitting ? 'Creating Project & Launching Researcher...' : 'Submit Reel & Start Production'}
        </button>
      </form>
    </div>
  );
};
