/**
 * File uploads (contract: docs/product/api/uploads.md): presign → PUT the bytes (no Authorization, exactly the
 * returned headers) → attach `{uploadId}` on the entity write. The limits are the §2 table, the same as the mock
 * server and the backend; the client checks first for a fast message, the server checks again.
 */
import { apiRequest, API_BASE_URL, ApiError, jsonBody } from './api';
import type { IsoDateTime } from './api/types';

const MB = 1024 * 1024;
const IMAGES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type UploadPurpose = 'PRODUCT_IMAGE' | 'PRODUCT_VIDEO' | 'SHOP_LOGO' | 'SHOP_BANNER' | 'SELLER_ID_IMAGE' | 'SELLER_DOCUMENT' | 'RETURN_PHOTO';

export const UPLOAD_LIMITS: Record<UploadPurpose, { types: readonly string[]; maxBytes: number; maxCount: number; message: string }> = {
  PRODUCT_IMAGE: { types: IMAGES, maxBytes: 5 * MB, maxCount: 9, message: 'Images must be JPG, PNG or WebP, up to 5 MB.' },
  PRODUCT_VIDEO: { types: ['video/mp4'], maxBytes: 50 * MB, maxCount: 1, message: 'Videos must be MP4, up to 50 MB.' },
  SHOP_LOGO: { types: IMAGES, maxBytes: 5 * MB, maxCount: 1, message: 'Images must be JPG, PNG or WebP, up to 5 MB.' },
  SHOP_BANNER: { types: IMAGES, maxBytes: 5 * MB, maxCount: 1, message: 'Images must be JPG, PNG or WebP, up to 5 MB.' },
  SELLER_ID_IMAGE: { types: IMAGES, maxBytes: 5 * MB, maxCount: 2, message: 'Images must be JPG, PNG or WebP, up to 5 MB.' },
  SELLER_DOCUMENT: { types: [...IMAGES, 'application/pdf'], maxBytes: 10 * MB, maxCount: 5, message: 'Files must be JPG, PNG, WebP or PDF, up to 10 MB.' },
  RETURN_PHOTO: { types: IMAGES, maxBytes: 5 * MB, maxCount: 5, message: 'Images must be JPG, PNG or WebP, up to 5 MB.' },
};

export interface UploadCandidate { uri: string; name?: string | null; type?: string | null; size?: number | null }
export interface UploadResult { uploadId: string; previewUrl: string }

export interface PresignResponse { uploadId: string; objectKey: string; uploadUrl: string; method: 'PUT'; headers: Record<string, string>; expiresAt: IsoDateTime }

/** Reference to an uploaded file, attached to an entity write (uploads contract §4). */
export interface UploadRef { uploadId: string }
/** A private file as read back: `url` is short-lived (about 5 minutes). */
export interface PrivateFile { objectKey: string; name: string; contentType: string; size: number; url: string; expiresAt: IsoDateTime }

/** Returns the message to show when the file breaks the purpose's rules, or `undefined` when it is fine. */
export function validateFile(purpose: UploadPurpose, file: { type?: string | null; size?: number | null }): string | undefined {
  const limit = UPLOAD_LIMITS[purpose];
  if (!file.type || !limit.types.includes(file.type)) return limit.message;
  if (file.size != null && (file.size <= 0 || file.size > limit.maxBytes)) return limit.message;
  return undefined;
}

/** `accept`-style list for pickers and docs: `image/jpeg, image/png, image/webp`. */
export const acceptList = (purpose: UploadPurpose) => UPLOAD_LIMITS[purpose].types.join(', ');

/** The upload host may be relative (the mock) or another host (presigned storage URL). */
export function resolveUploadUrl(uploadUrl: string, apiBase: string = API_BASE_URL): string {
  if (/^https?:\/\//i.test(uploadUrl)) return uploadUrl;
  const origin = apiBase.replace(/\/api\/?$/, '').replace(/\/$/, '');
  return `${origin}${uploadUrl.startsWith('/') ? '' : '/'}${uploadUrl}`;
}

const mimeFromName = (name?: string | null) => ({ jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', mp4: 'video/mp4', pdf: 'application/pdf' } as Record<string, string>)[(/\.([a-z0-9]+)$/i.exec(name ?? '')?.[1] ?? '').toLowerCase()];

function putBytes(url: string, headers: Record<string, string>, body: Blob, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open('PUT', url);
    // Exactly the presigned headers, and never Authorization (the storage host would reject it).
    for (const [key, value] of Object.entries(headers)) request.setRequestHeader(key, value);
    request.upload.onprogress = (event) => { if (event.lengthComputable && event.total > 0) onProgress?.(Math.min(1, event.loaded / event.total)); };
    request.onload = () => (request.status >= 200 && request.status < 300 ? (onProgress?.(1), resolve()) : reject(new Error(`Upload failed (${request.status}).`)));
    request.onerror = () => reject(new Error('Could not upload the file. Check your connection and try again.'));
    request.onabort = () => reject(new Error('Upload cancelled.'));
    signal?.addEventListener('abort', () => request.abort());
    request.send(body);
  });
}

/**
 * Uploads one file: reads it, checks the purpose's limits, presigns, PUTs with progress (0 → 1).
 * Rejects with an `Error` whose message is safe to show (validation, a ProblemDetail `detail`, or a network line).
 */
export async function uploadFile(purpose: UploadPurpose, file: UploadCandidate, onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<UploadResult> {
  const blob = await (await fetch(file.uri)).blob();
  const type = file.type || blob.type || mimeFromName(file.name ?? file.uri);
  const size = blob.size || file.size || 0;
  const invalid = validateFile(purpose, { type, size });
  if (invalid) throw new Error(invalid);
  const name = file.name || file.uri.split(/[\\/]/).pop()?.split('?')[0] || 'file';
  let presign: PresignResponse;
  try {
    presign = await apiRequest<PresignResponse>('/uploads/presign', { method: 'POST', body: jsonBody({ purpose, contentType: type, size, fileName: name }) });
  } catch (error) {
    if (error instanceof ApiError) throw new Error(error.problem.detail ?? UPLOAD_LIMITS[purpose].message);
    throw error;
  }
  await putBytes(resolveUploadUrl(presign.uploadUrl), presign.headers, blob, onProgress, signal);
  return { uploadId: presign.uploadId, previewUrl: file.uri };
}
