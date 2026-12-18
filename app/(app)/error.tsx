'use client';

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const storage = /storage|BLOB/i.test(error.message);
  return (
    <div className="card mx-auto mt-6 max-w-lg text-center">
      <h1 className="text-lg font-semibold">This page could not load</h1>
      <p className="mt-2 text-sm text-slate-600">
        {storage ? error.message : 'Check the internet connection and try again.'}
      </p>
      <button type="button" className="btn btn-primary mt-4" onClick={reset}>
        Try again
      </button>
    </div>
  );
}
