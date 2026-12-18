import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="card mx-auto mt-6 max-w-lg text-center">
      <h1 className="text-lg font-semibold">Not found</h1>
      <p className="mt-2 text-sm text-slate-600">It may have been deleted on another phone.</p>
      <Link href="/" className="btn btn-primary mt-4">
        Go home
      </Link>
    </div>
  );
}
