'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { HeartPulse, LoaderCircle, Lock, ShieldCheck, User } from 'lucide-react';
import { Logo } from '@/components/Logo';

export default function LoginPage() {
  const [code, setCode] = useState('');
  const [admin, setAdmin] = useState(false);
  const [username, setUsername] = useState('');
  const [ended, setEnded] = useState(false);
  useEffect(() => setEnded(new URLSearchParams(window.location.search).has('ended')), []);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || !code.trim() || (admin && !username.trim())) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(admin ? { code, username } : { code }),
      });
      if (res.ok) {
        window.location.assign('/');
        return;
      }
      let message = 'Incorrect code. Try again.';
      try {
        const data = (await res.json()) as { error?: string };
        if (data.error) message = data.error;
      } catch {
        // keep the default message
      }
      setError(message);
    } catch {
      setError('No connection. Check the internet and try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10">
      <span className="pointer-events-none absolute -left-24 -top-24 h-80 w-80 rounded-full bg-teal-200/50 blur-3xl" aria-hidden="true" />
      <span className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-coral-200/50 blur-3xl" aria-hidden="true" />
      <section className="card relative w-full max-w-sm p-8 sm:p-8">
        <Logo size="lg" />

        <h1 className="mt-6 text-2xl font-bold tracking-tight">{admin ? 'Administrator sign-in' : 'Enter your family code'}</h1>
        <p className="mt-1 text-sm text-slate-500">
          Doctor visits, notes and medical papers for the whole family, in one place.
        </p>

        {ended && (
          <p role="status" className="mt-4 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
            That access code is no longer active. Ask for a new one.
          </p>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          {admin && (
            <div>
              <label htmlFor="admin-username" className="label">
                Username
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="admin-username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  className="input pl-10"
                />
              </div>
            </div>
          )}
          <div>
            <label htmlFor="access-code" className="label">
              Access code
            </label>
            <div className="relative">
              <Lock
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="access-code"
                type="password"
                autoComplete="current-password"
                autoCapitalize="none"
                autoFocus={!admin}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? 'access-code-error' : undefined}
                className="input pl-10"
              />
            </div>
            {error && (
              <p id="access-code-error" role="alert" className="mt-2 text-sm text-red-700">
                {error}
              </p>
            )}
          </div>

          <button type="submit" disabled={busy || !code.trim() || (admin && !username.trim())} className="btn btn-primary min-h-12 w-full text-base">
            {busy && <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />}
            Open
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            setAdmin((a) => !a);
            setError(null);
          }}
          className="mt-4 flex w-full items-center justify-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-slate-800"
        >
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          {admin ? 'Back to family code' : 'Administrator? Sign in with your username'}
        </button>
        <p className="mt-4 border-t border-stone-100 pt-4 text-center text-sm text-slate-500">
          New here?{' '}
          <Link href="/welcome" className="inline-flex items-center gap-1 font-semibold text-teal-700 hover:underline">
            <HeartPulse className="h-4 w-4" aria-hidden="true" />
            See what VisitBuddy does
          </Link>
        </p>
      </section>
    </main>
  );
}
