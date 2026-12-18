'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, LoaderCircle, Mic, Pause, Play, Square } from 'lucide-react';
import { uploadRecord } from '@/lib/client/api';
import { todayLocal } from '@/lib/format';

type Phase = 'idle' | 'recording' | 'paused' | 'saving' | 'failed';

const MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/aac'];

function pickMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  return MIME_TYPES.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
}

const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/**
 * Records the conversation with the doctor on this phone and saves it to the
 * visit. If saving fails, the recording stays here to retry or download.
 */
export function AudioRecorder({ visitId, memberId }: { visitId: string; memberId: string }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>('idle');
  const [consent, setConsent] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const chunks = useRef<Blob[]>([]);
  const audioContext = useRef<AudioContext | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const frame = useRef<number | null>(null);
  const recording = useRef<{ blob: Blob; name: string } | null>(null);
  const elapsed = useRef(0);

  const cleanup = () => {
    if (tick.current) clearInterval(tick.current);
    if (frame.current) cancelAnimationFrame(frame.current);
    tick.current = null;
    frame.current = null;
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    void audioContext.current?.close().catch(() => undefined);
    audioContext.current = null;
    setLevel(0);
  };

  useEffect(() => cleanup, []);

  // Leaving the page mid-recording would lose it.
  useEffect(() => {
    if (phase !== 'recording' && phase !== 'paused' && phase !== 'saving' && phase !== 'failed') return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [phase]);

  const save = async () => {
    const rec = recording.current;
    if (!rec) return;
    setPhase('saving');
    setError(null);
    setProgress(0);
    try {
      const minutes = Math.max(1, Math.round(elapsed.current / 60));
      await uploadRecord(
        rec.blob,
        rec.name,
        {
          memberId,
          visitId,
          kind: 'audio',
          title: `Visit recording (${minutes} min)`,
          date: todayLocal(),
        },
        setProgress
      );
      recording.current = null;
      setFailedUrl((url) => {
        if (url) URL.revokeObjectURL(url);
        return null;
      });
      setPhase('idle');
      setSeconds(0);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the recording.');
      setFailedUrl((url) => url ?? URL.createObjectURL(rec.blob));
      setPhase('failed');
    }
  };

  const start = async () => {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setError('This browser cannot record. Try Chrome or Safari, or upload a recording instead.');
      return;
    }
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
    } catch {
      setError('The microphone is blocked. Allow it in the browser settings and try again.');
      return;
    }

    const mimeType = pickMimeType();
    const rec = new MediaRecorder(
      stream.current,
      mimeType ? { mimeType, audioBitsPerSecond: 32_000 } : undefined
    );
    chunks.current = [];
    rec.ondataavailable = (e) => {
      if (e.data.size) chunks.current.push(e.data);
    };
    rec.onstop = () => {
      const type = (rec.mimeType || mimeType || 'audio/webm').split(';')[0];
      const extension = type.includes('mp4') || type.includes('aac') ? 'm4a' : 'webm';
      recording.current = {
        blob: new Blob(chunks.current, { type }),
        name: `visit-recording-${todayLocal()}.${extension}`,
      };
      chunks.current = [];
      cleanup();
      void save();
    };
    recorder.current = rec;
    rec.start(1000);

    // Simple level meter so you can see the phone is hearing.
    try {
      const context = new AudioContext();
      const analyser = context.createAnalyser();
      analyser.fftSize = 512;
      context.createMediaStreamSource(stream.current).connect(analyser);
      audioContext.current = context;
      const samples = new Uint8Array(analyser.fftSize);
      const draw = () => {
        analyser.getByteTimeDomainData(samples);
        let peak = 0;
        for (const s of samples) peak = Math.max(peak, Math.abs(s - 128));
        setLevel(Math.min(1, peak / 64));
        frame.current = requestAnimationFrame(draw);
      };
      draw();
    } catch {
      // The meter is optional.
    }

    elapsed.current = 0;
    setSeconds(0);
    tick.current = setInterval(() => {
      if (recorder.current?.state !== 'recording') return;
      elapsed.current += 1;
      setSeconds(elapsed.current);
    }, 1000);
    setPhase('recording');
  };

  const pause = () => {
    if (recorder.current?.state === 'recording') {
      recorder.current.pause();
      setPhase('paused');
    } else if (recorder.current?.state === 'paused') {
      recorder.current.resume();
      setPhase('recording');
    }
  };

  const stop = () => {
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
  };

  const active = phase === 'recording' || phase === 'paused';

  return (
    <div className="rounded-xl border border-slate-200 p-3">
      <div className="flex items-center gap-2">
        <Mic className="h-4 w-4 text-teal-700" aria-hidden="true" />
        <h3 className="text-sm font-semibold">Record the doctor</h3>
      </div>

      {phase === 'idle' && (
        <>
          <label className="mt-2 flex items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="mt-1 h-4 w-4 accent-teal-700"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            The doctor agreed to be recorded.
          </label>
          <button type="button" className="btn btn-primary mt-3 w-full" disabled={!consent} onClick={start}>
            <Mic className="h-4 w-4" aria-hidden="true" />
            Start recording
          </button>
        </>
      )}

      {active && (
        <div className="mt-3">
          <div className="flex items-center gap-3">
            <span
              className={`h-3 w-3 rounded-full ${phase === 'recording' ? 'animate-pulse bg-red-600' : 'bg-slate-400'}`}
              aria-hidden="true"
            />
            <span className="font-mono text-lg tabular-nums" aria-live="off">
              {clock(seconds)}
            </span>
            <span className="text-sm text-slate-500">{phase === 'paused' ? 'Paused' : 'Recording…'}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <div className="h-full bg-teal-600 transition-[width] duration-75" style={{ width: `${level * 100}%` }} />
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-secondary" onClick={pause}>
              {phase === 'paused' ? (
                <Play className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Pause className="h-4 w-4" aria-hidden="true" />
              )}
              {phase === 'paused' ? 'Resume' : 'Pause'}
            </button>
            <button type="button" className="btn bg-red-600 text-white hover:bg-red-700" onClick={stop}>
              <Square className="h-4 w-4" aria-hidden="true" />
              Stop and save
            </button>
          </div>
          <p className="mt-2 text-xs text-slate-500">Keep this screen open while recording.</p>
        </div>
      )}

      {phase === 'saving' && (
        <p className="mt-3 flex items-center gap-2 text-sm text-slate-600" aria-live="polite">
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
          Saving the recording… {progress}%
        </p>
      )}

      {phase === 'failed' && (
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button type="button" className="btn btn-primary" onClick={() => void save()}>
              Retry saving
            </button>
            {failedUrl && recording.current && (
              <a className="btn btn-secondary" href={failedUrl} download={recording.current.name}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Download
              </a>
            )}
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
