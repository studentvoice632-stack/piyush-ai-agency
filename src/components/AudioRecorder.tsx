import React, { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, RotateCcw, Square, Check, AlertCircle } from 'lucide-react';
import { formatDuration, getVoiceCapabilities } from '../services/voice';

interface AudioRecorderProps {
  onSubmit: (blob: Blob, durationSec: number) => void | Promise<unknown>;
  submitLabel?: string;
  compact?: boolean;
}

type RecState = 'idle' | 'recording' | 'paused' | 'preview';

export const AudioRecorder: React.FC<AudioRecorderProps> = ({
  onSubmit,
  submitLabel = 'Submit Recording',
  compact = false,
}) => {
  const caps = getVoiceCapabilities();
  const [state, setState] = useState<RecState>('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState('');
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);

  const cleanupStream = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupStream();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const startTimer = () => {
    if (timerRef.current) window.clearInterval(timerRef.current);
    timerRef.current = window.setInterval(() => {
      setElapsed((prev) => prev + 1);
    }, 1000);
  };

  const handleStart = async () => {
    setError('');
    if (!caps.mediaRecorder) {
      setError('Audio recording is not supported in this browser. You can upload an audio file instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const opts = caps.preferredAudioMime ? { mimeType: caps.preferredAudioMime } : undefined;
      const mr = new MediaRecorder(stream, opts);
      recorderRef.current = mr;

      mr.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      mr.onstop = () => {
        const mime = mr.mimeType || caps.preferredAudioMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        if (previewUrl) URL.revokeObjectURL(previewUrl);
        const url = URL.createObjectURL(blob);
        setRecordedBlob(blob);
        setPreviewUrl(url);
        setState('preview');
        cleanupStream();
      };

      mr.start(250);
      setElapsed(0);
      setState('recording');
      startTimer();
    } catch (err) {
      cleanupStream();
      setError(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow microphone access in your browser settings.'
          : 'Could not access microphone. Check device permissions and HTTPS/localhost context.'
      );
    }
  };

  const handlePause = () => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.pause();
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setState('paused');
    }
  };

  const handleResume = () => {
    if (recorderRef.current?.state === 'paused') {
      recorderRef.current.resume();
      startTimer();
      setState('recording');
    }
  };

  const handleStop = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setRecordedBlob(null);
    setElapsed(0);
    setState('idle');
    setError('');
  };

  const handleSubmit = async () => {
    if (!recordedBlob) return;
    setSubmitting(true);
    try {
      await onSubmit(recordedBlob, elapsed);
      handleReset();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={compact ? 'stack gap-2' : 'card-elevated stack gap-3'}>
      <div className="row-between">
        <div className="row gap-2">
          <span
            className={`dot ${state === 'recording' ? 'dot-danger' : state === 'paused' ? 'dot-warning' : state === 'preview' ? 'dot-success' : 'dot-muted'}`}
          />
          <span style={{ fontSize: '0.82rem', fontWeight: 600 }}>
            {state === 'idle'
              ? 'Ready to Record'
              : state === 'recording'
                ? 'Recording...'
                : state === 'paused'
                  ? 'Paused'
                  : 'Preview Take'}
          </span>
        </div>
        <span className="mono" style={{ fontSize: '0.86rem', color: state === 'recording' ? '#fca5a5' : 'var(--text-secondary)' }}>
          {formatDuration(elapsed)}
        </span>
      </div>

      {error && (
        <div className="row gap-2" style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--danger-soft)', color: '#fca5a5', fontSize: '0.78rem' }}>
          <AlertCircle size={15} style={{ flexShrink: 0 }} />
          <span>{error}</span>
        </div>
      )}

      {!caps.mediaRecorder && !error && (
        <div style={{ fontSize: '0.76rem', color: 'var(--warning)' }}>
          Browser MediaRecorder unavailable — upload an audio file as fallback.
        </div>
      )}

      {state === 'preview' && previewUrl && (
        <audio controls src={previewUrl} style={{ width: '100%', height: 40 }} />
      )}

      <div className="row-wrap">
        {state === 'idle' && (
          <button type="button" className="btn btn-primary btn-sm" onClick={handleStart} disabled={!caps.mediaRecorder}>
            <Mic size={15} />
            Start Recording
          </button>
        )}

        {state === 'recording' && (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handlePause}>
              <Pause size={15} />
              Pause
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleStop}>
              <Square size={14} />
              Stop
            </button>
          </>
        )}

        {state === 'paused' && (
          <>
            <button type="button" className="btn btn-primary btn-sm" onClick={handleResume}>
              <Play size={15} />
              Resume
            </button>
            <button type="button" className="btn btn-danger btn-sm" onClick={handleStop}>
              <Square size={14} />
              Stop
            </button>
          </>
        )}

        {state === 'preview' && (
          <>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleReset} disabled={submitting}>
              <RotateCcw size={14} />
              Record Again
            </button>
            <button type="button" className="btn btn-success btn-sm" onClick={handleSubmit} disabled={submitting}>
              <Check size={15} />
              {submitting ? 'Saving...' : submitLabel}
            </button>
          </>
        )}
      </div>
    </div>
  );
};
