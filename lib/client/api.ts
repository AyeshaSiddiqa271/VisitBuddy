'use client';

import { upload } from '@vercel/blob/client';
import type { FileKind, RecordFile } from '@/lib/types';

/** JSON call to our own API. Throws an Error with a readable message. */
export async function api<T = unknown>(
  url: string,
  method: 'POST' | 'PATCH' | 'DELETE',
  body?: unknown
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new Error('No connection. Check the internet and try again.');
  }
  if (response.status === 401) {
    window.location.assign('/login');
    throw new Error('Please sign in again.');
  }
  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // keep null
  }
  if (!response.ok) {
    const message = (data as { error?: string } | null)?.error;
    throw new Error(message || 'Something went wrong. Please try again.');
  }
  return data as T;
}

const TYPE_BY_EXTENSION: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heif',
  gif: 'image/gif',
  pdf: 'application/pdf',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'audio/mp4',
  wav: 'audio/wav',
  webm: 'audio/webm',
  ogg: 'audio/ogg',
  aac: 'audio/aac',
  amr: 'audio/amr',
  '3gp': 'audio/3gpp',
};

/** The type to store a file under: the browser's own type, else the extension's. */
export function contentTypeFor(reportedType: string, filename: string): string {
  const reported = (reportedType || '').split(';')[0].trim().toLowerCase();
  if (reported && reported !== 'application/octet-stream') return reported;
  const extension = filename.includes('.') ? (filename.split('.').pop() ?? '').toLowerCase() : '';
  return TYPE_BY_EXTENSION[extension] ?? 'application/octet-stream';
}

export function isAllowedType(type: string): boolean {
  return (
    type.startsWith('image/') ||
    type.startsWith('audio/') ||
    type === 'application/pdf' ||
    type === 'video/webm' ||
    type === 'video/mp4'
  );
}

function safeFilename(name: string): string {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-.]+/, '');
  return (cleaned || 'file').slice(-100);
}

export interface RecordDetails {
  memberId: string;
  visitId?: string | null;
  kind: FileKind;
  title: string;
  date?: string;
  doctor?: string;
  hospital?: string;
  tags?: string;
  notes?: string;
}

/**
 * Sends the file straight to the private Blob store, then saves its details.
 * `onProgress` gets 0-100.
 */
export async function uploadRecord(
  file: Blob,
  filename: string,
  details: RecordDetails,
  onProgress?: (percent: number) => void
): Promise<RecordFile> {
  const contentType = contentTypeFor(file.type, filename);
  if (!isAllowedType(contentType)) {
    throw new Error('Only photos, PDFs and audio files can be saved.');
  }
  const pathname = `uploads/${crypto.randomUUID()}/${safeFilename(filename)}`;
  let storedPath: string;
  try {
    const stored = await upload(pathname, file, {
      access: 'private',
      handleUploadUrl: '/api/upload',
      contentType,
      multipart: file.size > 8 * 1024 * 1024,
      onUploadProgress: ({ percentage }) => onProgress?.(Math.min(99, Math.round(percentage))),
    });
    storedPath = stored.pathname;
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    throw new Error(
      /too large|size/i.test(message)
        ? 'This file is too big (the limit is 200 MB).'
        : 'The upload did not finish. Check the internet and try again.'
    );
  }
  const saved = await api<RecordFile>('/api/files', 'POST', { ...details, pathname: storedPath });
  onProgress?.(100);
  return saved;
}

/** Side of the square profile photo, in pixels (sharp on any screen, about 50-100 KB). */
const PHOTO_SIDE = 512;

async function decodeImage(file: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  if ('createImageBitmap' in window) {
    try {
      return await createImageBitmap(file);
    } catch {
      // fall back to <img> below (some browsers decode more types there)
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Crops the middle square of a photo and shrinks it to PHOTO_SIDE, as JPEG. */
async function squarePhoto(file: Blob): Promise<Blob> {
  let image: CanvasImageSource & { width: number; height: number };
  try {
    image = await decodeImage(file);
  } catch {
    throw new Error('This photo cannot be opened. Try a JPG or PNG photo.');
  }
  const side = Math.min(image.width, image.height);
  const out = Math.min(PHOTO_SIDE, side);
  const canvas = document.createElement('canvas');
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('This browser cannot prepare the photo.');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, out, out);
  ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, out, out);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not prepare the photo.'))), 'image/jpeg', 0.86)
  );
}

/** Sets a family member's profile photo: crop, shrink, upload to the private store, then link it. */
export async function uploadMemberPhoto(memberId: string, file: File): Promise<void> {
  if (!contentTypeFor(file.type, file.name).startsWith('image/')) {
    throw new Error('Choose a photo (JPG or PNG).');
  }
  const photo = await squarePhoto(file);
  let storedPath: string;
  try {
    const stored = await upload(`uploads/${crypto.randomUUID()}/photo.jpg`, photo, {
      access: 'private',
      handleUploadUrl: '/api/upload',
      contentType: 'image/jpeg',
    });
    storedPath = stored.pathname;
  } catch {
    throw new Error('The photo did not upload. Check the internet and try again.');
  }
  await api(`/api/members/${memberId}/photo`, 'POST', { pathname: storedPath });
}
