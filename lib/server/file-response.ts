import { get, issueSignedToken, presignUrl } from '@vercel/blob';
import type { RecordFile } from '@/lib/types';
import { ServiceError } from './errors';

const LINK_MINUTES = 15;
const NO_STORE = { 'Cache-Control': 'private, no-store, max-age=0' };

/**
 * Opens a stored file. The file stays private: the browser is sent to a
 * short-lived signed link (so audio can seek and big files load fast). If
 * signing is unavailable, the file is streamed through the server instead.
 * The caller has already checked that this person may see the file.
 */
export async function fileResponse(
  file: Pick<RecordFile, 'pathname' | 'contentType'>,
  options: { cacheSeconds?: number } = {}
): Promise<Response> {
  // Profile photos carry their version in the address, so the browser may keep the redirect a while.
  const cache = options.cacheSeconds
    ? { 'Cache-Control': `private, max-age=${options.cacheSeconds}` }
    : NO_STORE;
  try {
    const token = await issueSignedToken({
      pathname: file.pathname,
      operations: ['get'],
      validUntil: Date.now() + LINK_MINUTES * 60_000,
    });
    const { presignedUrl } = await presignUrl(token, {
      operation: 'get',
      pathname: file.pathname,
      access: 'private',
    });
    return new Response(null, { status: 302, headers: { Location: presignedUrl, ...cache } });
  } catch (err) {
    console.error('[visitbuddy] presign failed, streaming instead:', err instanceof Error ? err.name : typeof err);
  }

  const result = await get(file.pathname, { access: 'private' });
  if (!result || result.statusCode !== 200) {
    throw new ServiceError('The file is missing from storage.', 404);
  }
  return new Response(result.stream, {
    headers: {
      'Content-Type': file.contentType || result.blob.contentType,
      'Content-Length': String(result.blob.size),
      ...cache,
    },
  });
}
