import { sessionFromRequest, type Session } from './auth';
import { actionLabel, isWorkspaceActive, touchActivity } from './access';
import { ServiceError, errorResponse } from './errors';
import { runInWorkspace } from './store';

/** Parses a JSON request body into an object, or throws a 400 ServiceError. */
export async function readJsonObject(request: Request): Promise<Record<string, unknown>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ServiceError('Invalid request body.', 400);
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new ServiceError('Invalid request body.', 400);
  }
  return body as Record<string, unknown>;
}

/**
 * The signed-in person for this request, or null. Besides a valid cookie the
 * access code must still be active: revoking or deleting a code locks that
 * person out within seconds, even though their cookie is still signed.
 */
export async function authorize(request: Request): Promise<Session | null> {
  const session = sessionFromRequest(request);
  if (!session) return null;
  return (await isWorkspaceActive(session.wid)) ? session : null;
}

const NOT_SIGNED_IN = () => Response.json({ error: 'Not signed in.' }, { status: 401 });

/**
 * Runs `work` for a signed-in person with all data calls bound to their own
 * workspace. For handlers that answer with a file or redirect instead of JSON.
 */
export async function withSession(
  request: Request,
  work: (session: Session) => Promise<Response>,
  options: { admin?: boolean } = {}
): Promise<Response> {
  try {
    const session = await authorize(request);
    if (!session) return NOT_SIGNED_IN();
    if (options.admin && session.role !== 'admin') {
      return Response.json({ error: 'Only the administrator can do this.' }, { status: 403 });
    }
    return await runInWorkspace(session.wid, () => work(session));
  } catch (err) {
    return errorResponse(err);
  }
}

/**
 * Every API handler runs through this: it checks the session cookie itself
 * (the proxy checks too, but handlers must not rely on it alone), runs the
 * work inside the person's own workspace and turns errors into safe JSON.
 */
export async function handle(
  request: Request,
  work: (session: Session) => Promise<unknown>,
  options: { admin?: boolean } = {}
): Promise<Response> {
  return withSession(
    request,
    async (session) => {
      const result = await work(session);
      if (request.method !== 'GET') {
        await touchActivity(session.wid, actionLabel(request.method, new URL(request.url).pathname));
      }
      return Response.json(result ?? { ok: true });
    },
    options
  );
}
