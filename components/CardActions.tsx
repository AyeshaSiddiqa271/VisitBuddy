'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, Printer, RotateCcw } from 'lucide-react';
import { api } from '@/lib/client/api';
import { whatsappUrl } from '@/lib/share-text';

/** Print, send or reset the emergency card's link (the QR code). */
export function CardActions({ memberId, name, url }: { memberId: string; name: string; url: string }) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const message = `Emergency medical card for ${name} (allergies, blood group, medicines):\n${url}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setError('Copy did not work here.');
    }
  };

  const reset = async () => {
    if (!window.confirm('Make a new QR code? Every printed card and sent link for this person stops working.')) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/members/${memberId}/card`, 'DELETE');
      setCopied(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reset.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="print:hidden">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          <Printer className="h-4 w-4" aria-hidden="true" />
          Print
        </button>
        <a href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
          Send on WhatsApp
        </a>
        <button type="button" className="btn btn-secondary" onClick={copy}>
          {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied ? 'Copied' : 'Copy link'}
        </button>
        <button type="button" className="btn btn-danger" onClick={reset} disabled={busy}>
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          New QR code
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Anyone who scans the QR code sees this card (not visits or papers). Print it for a wallet or school bag. If a
        card is lost, tap “New QR code”.
      </p>
      <a href={url} target="_blank" rel="noopener" className="sr-only" data-testid="card-link">
        {url}
      </a>
      {error && (
        <p role="alert" className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
