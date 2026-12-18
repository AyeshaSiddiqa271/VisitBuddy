import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { isUploadPathname } from '@/lib/server/family';
import { ServiceError } from '@/lib/server/errors';
import { handle, readJsonObject } from '@/lib/server/route';
import { isStorageConfigured } from '@/lib/server/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Biggest single file: a long recording or a big scan PDF. */
const MAX_FILE_BYTES = 200 * 1024 * 1024;

/**
 * Issues one-time upload tokens so the browser sends photos, PDFs and audio
 * straight to the private Blob store (bypassing Vercel's 4.5 MB request limit).
 * Only into a fresh uploads/<uuid>/ folder, only these file types.
 */
export function POST(request: Request): Promise<Response> {
  return handle(request, async () => {
    if (!isStorageConfigured()) {
      throw new ServiceError('File storage is not set up on the server.', 503);
    }
    const body = (await readJsonObject(request)) as unknown as HandleUploadBody;
    return handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!isUploadPathname(pathname)) throw new Error('Invalid upload path.');
        return {
          allowedContentTypes: [
            'image/*',
            'application/pdf',
            'audio/*',
            'video/webm',
            'video/mp4',
          ],
          maximumSizeInBytes: MAX_FILE_BYTES,
          addRandomSuffix: false,
        };
      },
      // No onUploadCompleted: the browser saves the record details itself (POST /api/files).
    });
  });
}
