'use client';

import { useEffect, useRef, useState } from 'react';
import { Camera, Check, LoaderCircle, X } from 'lucide-react';
import { pagesToPdf } from '@/lib/client/pages-pdf';
import { todayLocal } from '@/lib/format';

/** Longest side of a saved page: sharp enough to read, small enough to upload on clinic Wi-Fi. */
const MAX_SIDE = 2000;

interface Page {
  blob: Blob;
  url: string;
}

/**
 * Full-screen camera inside the app: photograph a report page by page, check
 * the pages, then save. One page is saved as a photo; several pages become one
 * PDF. If the camera cannot start, `onUnavailable` falls back to the phone's
 * own camera picker.
 */
export function CameraScanner({
  onDone,
  onClose,
  onUnavailable,
}: {
  onDone: (files: File[]) => void;
  onClose: () => void;
  onUnavailable: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [ready, setReady] = useState(false);
  const [pages, setPages] = useState<Page[]>([]);
  const [flash, setFlash] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        onUnavailable();
        return;
      }
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
        if (cancelled) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream.current = media;
        if (video.current) {
          video.current.srcObject = media;
          await video.current.play().catch(() => undefined);
        }
        setReady(true);
      } catch {
        if (!cancelled) onUnavailable();
      }
    })();
    return () => {
      cancelled = true;
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
    };
  }, [onUnavailable]);

  // Free the page previews when the scanner closes.
  const pagesRef = useRef(pages);
  pagesRef.current = pages;
  useEffect(() => () => pagesRef.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const snap = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const scale = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(v.videoWidth * scale);
    canvas.height = Math.round(v.videoHeight * scale);
    canvas.getContext('2d')?.drawImage(v, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setPages((list) => [...list, { blob, url: URL.createObjectURL(blob) }]);
        setFlash(true);
        setTimeout(() => setFlash(false), 150);
      },
      'image/jpeg',
      0.85
    );
  };

  const removePage = (index: number) =>
    setPages((list) => {
      URL.revokeObjectURL(list[index].url);
      return list.filter((_, i) => i !== index);
    });

  const close = () => {
    if (pages.length && !window.confirm(`Discard ${pages.length} photographed page(s)?`)) return;
    onClose();
  };

  const done = async () => {
    if (!pages.length) return;
    setSaving(true);
    setError(null);
    try {
      const stamp = `${todayLocal()}-${Date.now().toString(36)}`;
      const file =
        pages.length === 1
          ? new File([pages[0].blob], `scan-${stamp}.jpg`, { type: 'image/jpeg' })
          : await pagesToPdf(
              pages.map((p) => p.blob),
              `scan-${stamp}.pdf`
            );
      onDone([file]);
    } catch {
      setError('Could not put the pages together. Try again.');
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white" role="dialog" aria-modal="true" aria-label="Camera">
      <div className="flex items-center justify-between px-4 py-3">
        <button type="button" onClick={close} className="btn min-h-10 px-3 text-white hover:bg-white/10" aria-label="Close camera">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <span className="text-sm text-white/80">
          {pages.length ? `${pages.length} page${pages.length === 1 ? '' : 's'}` : 'Point at the paper'}
        </span>
        <button
          type="button"
          onClick={done}
          disabled={!pages.length || saving}
          className="btn min-h-10 bg-teal-600 px-4 text-white hover:bg-teal-500"
        >
          {saving ? <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
          Done
        </button>
      </div>

      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted autoPlay className="h-full w-full object-contain" />
        {!ready && (
          <p className="absolute inset-0 flex items-center justify-center gap-2 text-white/80">
            <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> Starting the camera…
          </p>
        )}
        {flash && <div className="absolute inset-0 bg-white/70" aria-hidden="true" />}
      </div>

      {pages.length > 0 && (
        <ul className="flex gap-2 overflow-x-auto px-4 py-2" aria-label="Photographed pages">
          {pages.map((page, i) => (
            <li key={page.url} className="relative shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={page.url} alt={`Page ${i + 1}`} className="h-16 w-12 rounded object-cover" />
              <button
                type="button"
                onClick={() => removePage(i)}
                className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/80 text-white"
                aria-label={`Remove page ${i + 1}`}
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-col items-center gap-2 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
        <button
          type="button"
          onClick={snap}
          disabled={!ready || saving}
          className="flex h-18 w-18 items-center justify-center rounded-full border-4 border-white bg-white/20 disabled:opacity-40"
          aria-label="Take photo of this page"
        >
          <Camera className="h-7 w-7" aria-hidden="true" />
        </button>
        <p className="text-center text-xs text-white/70">
          Take one photo per page. Several pages are saved together as one PDF.
        </p>
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
