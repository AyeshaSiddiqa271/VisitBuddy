/**
 * An error whose message is safe to show in the UI. Anything else is replaced
 * by a generic message, so internal error text never reaches the browser.
 */
export class ServiceError extends Error {
  readonly status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = 'ServiceError';
    this.status = status;
  }
}

export function errorResponse(
  err: unknown,
  fallbackMessage = 'Something went wrong. Please try again.'
): Response {
  if (err instanceof ServiceError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  // Log the error type only: messages can echo health details.
  console.error('[visitbuddy] unexpected error:', err instanceof Error ? err.name : typeof err);
  return Response.json({ error: fallbackMessage }, { status: 500 });
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
