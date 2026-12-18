'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, LoaderCircle, Share2, Link2Off, X } from 'lucide-react';
import { api } from '@/lib/client/api';
import { formatDate } from '@/lib/format';
import { visitShareMessage, whatsappUrl } from '@/lib/share-text';
import type { Member, Visit } from '@/lib/types';

interface Share {
  token: string;
  expiresAt: string;
  visit: Visit;
  member: Member;
}

const DAYS = [
  { value: 1, label: '1 day' },
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
];

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true" fill="currentColor">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.8-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.3 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.2-.2-.4-.3Z" />
    </svg>
  );
}

/**
 * "Share" on a visit: makes a read-only link that expires, and sends it with a
 * short summary through WhatsApp (or any app). No WhatsApp account or API needed.
 */
export function ShareVisit({ visitId, onClose }: { visitId: string; onClose: () => void }) {
  const [days, setDays] = useState(7);
  const [share, setShare] = useState<Share | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [stopped, setStopped] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const create = useCallback(async (length: number) => {
    setBusy(true);
    setError(null);
    setCopied(false);
    try {
      setShare(await api<Share>(`/api/visits/${visitId}/share`, 'POST', { days: length }));
      setStopped(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not make the link.');
    } finally {
      setBusy(false);
    }
  }, [visitId]);

  useEffect(() => {
    void create(days);
  }, [create, days]);

  const url = share ? `${window.location.origin}/s/${share.token}` : '';
  const message = share ? visitShareMessage(share.visit, share.member, url, share.expiresAt) : '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
    } catch {
      setError('Copy did not work here. Long-press the link to copy it.');
    }
  };

  const shareOther = async () => {
    try {
      await navigator.share({ title: 'Doctor visit', text: message });
    } catch {
      // cancelled
    }
  };

  const stop = async () => {
    if (!window.confirm('Stop sharing? Every link sent for this visit stops working.')) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/visits/${visitId}/share`, 'DELETE');
      setShare(null);
      setStopped(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not stop sharing.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-4 rounded-2xl border border-teal-200 bg-teal-50/60 p-4" role="region" aria-label="Share this visit">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold">Share this visit</h2>
        <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-800" aria-label="Close sharing">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        Sends a short summary and a read-only link. Whoever gets it can see this visit and its papers, without the
        family code, until the link expires.
      </p>

      <fieldset className="mt-3">
        <legend className="text-sm font-medium text-slate-700">Link works for</legend>
        <div className="mt-1 flex gap-2">
          {DAYS.map((d) => (
            <button
              key={d.value}
              type="button"
              onClick={() => setDays(d.value)}
              aria-pressed={days === d.value}
              className={`btn min-h-9 px-3 py-1 ${days === d.value ? 'btn-primary' : 'btn-secondary'}`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </fieldset>

      {busy && !share && (
        <p className="mt-3 flex items-center gap-2 text-sm text-slate-600">
          <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" /> Making the link…
        </p>
      )}

      {share && (
        <>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            <a
              href={whatsappUrl(message)}
              target="_blank"
              rel="noopener noreferrer"
              className="btn bg-[#25D366] text-white hover:bg-[#1ebe5b]"
            >
              <WhatsAppIcon />
              WhatsApp
            </a>
            <button type="button" className="btn btn-secondary" onClick={copy}>
              {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {copied ? 'Copied' : 'Copy message'}
            </button>
            {typeof navigator !== 'undefined' && 'share' in navigator && (
              <button type="button" className="btn btn-secondary" onClick={shareOther}>
                <Share2 className="h-4 w-4" aria-hidden="true" />
                Other apps
              </button>
            )}
          </div>
          <p className="mt-2 break-all text-xs text-slate-500">
            Link (until {formatDate(share.expiresAt)}):{' '}
            <a href={url} target="_blank" rel="noopener" className="text-teal-700 underline" data-testid="share-link">
              {url}
            </a>
          </p>
        </>
      )}

      {stopped && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm font-medium text-slate-700">
          Sharing stopped. Old links no longer work.
          <button type="button" className="btn btn-secondary min-h-9 px-3 py-1" onClick={() => void create(days)} disabled={busy}>
            Make a new link
          </button>
        </div>
      )}

      <button type="button" className="btn btn-ghost mt-2 px-2 text-red-700" onClick={stop} disabled={busy}>
        <Link2Off className="h-4 w-4" aria-hidden="true" />
        Stop sharing (cancel all links)
      </button>
      {error && (
        <p role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
