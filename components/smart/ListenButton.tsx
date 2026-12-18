'use client';

import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Square, Volume2 } from 'lucide-react';

/**
 * Reads a summary aloud. With the AI switched on it asks the server for a
 * natural voice; if that is unavailable (or fails) it falls back to the
 * voice built into the phone or computer, which costs nothing.
 */
export function ListenButton({ text, aiReady, label = 'Listen' }: { text: string; aiReady: boolean; label?: string }) {
  const [state, setState] = useState<'idle' | 'loading' | 'playing'>('idle');
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);

  const stop = () => {
    audio.current?.pause();
    audio.current = null;
    if (url.current) URL.revokeObjectURL(url.current);
    url.current = null;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
    setState('idle');
  };
  useEffect(() => stop, []);

  const browserVoice = () => {
    if (!('speechSynthesis' in window)) return false;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setState('idle');
    utterance.onerror = () => setState('idle');
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    setState('playing');
    return true;
  };

  const start = async () => {
    if (state !== 'idle') return stop();
    if (!aiReady) {
      browserVoice();
      return;
    }
    setState('loading');
    try {
      const res = await fetch('/api/ai/speech', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) throw new Error('speech failed');
      const blob = await res.blob();
      url.current = URL.createObjectURL(blob);
      const player = new Audio(url.current);
      audio.current = player;
      player.onended = () => stop();
      player.onerror = () => stop();
      await player.play();
      setState('playing');
    } catch {
      if (!browserVoice()) setState('idle');
    }
  };

  return (
    <button type="button" onClick={start} className="btn btn-secondary" aria-pressed={state === 'playing'}>
      {state === 'loading' ? (
        <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
      ) : state === 'playing' ? (
        <Square className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Volume2 className="h-4 w-4" aria-hidden="true" />
      )}
      {state === 'playing' ? 'Stop' : label}
    </button>
  );
}
