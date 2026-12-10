import { useCallback, useRef, useState } from 'react';
import { uploadFile, type UploadCandidate } from '@/lib/uploads';
import { maxReturnPhotos } from './logic';

export interface ReturnPhoto {
  id: string;
  uri: string;
  status: 'uploading' | 'done' | 'error';
  /** 0 → 1 while uploading. */
  progress: number;
  uploadId?: string;
  error?: string;
}

/**
 * Evidence photos of a return: each one is uploaded as soon as it is picked (`RETURN_PHOTO`: JPG/PNG/WebP, 5 MB, at most 5),
 * with progress, retry and remove. `references` is what the return carries (`photos: [{uploadId}]`); `busy` and
 * `failed` tell the form to wait or to ask the shopper to retry or remove.
 */
export function useReturnPhotos() {
  const [photos, setPhotos] = useState<ReturnPhoto[]>([]);
  const controllers = useRef(new Map<string, AbortController>());
  const counter = useRef(0);

  const patch = useCallback((id: string, change: Partial<ReturnPhoto>) => setPhotos((current) => current.map((photo) => (photo.id === id ? { ...photo, ...change } : photo))), []);

  const start = useCallback((id: string, candidate: UploadCandidate) => {
    const controller = new AbortController();
    controllers.current.set(id, controller);
    patch(id, { status: 'uploading', progress: 0, error: undefined });
    uploadFile('RETURN_PHOTO', candidate, (progress) => patch(id, { progress }), controller.signal)
      .then((result) => patch(id, { status: 'done', progress: 1, uploadId: result.uploadId }))
      .catch((error: unknown) => { if (!controller.signal.aborted) patch(id, { status: 'error', error: error instanceof Error ? error.message : 'Could not upload the photo.' }); })
      .finally(() => controllers.current.delete(id));
  }, [patch]);

  /** Adds up to the free slots; extra picks are ignored. Returns how many were added. */
  const add = useCallback((candidates: UploadCandidate[]) => {
    const free = Math.max(0, maxReturnPhotos - photos.length);
    const accepted = candidates.slice(0, free);
    const created = accepted.map((candidate) => ({ photo: { id: `photo-${counter.current += 1}`, uri: candidate.uri, status: 'uploading', progress: 0 } as ReturnPhoto, candidate }));
    setPhotos((current) => [...current, ...created.map((entry) => entry.photo)].slice(0, maxReturnPhotos));
    created.forEach((entry) => start(entry.photo.id, entry.candidate));
    return created.length;
  }, [photos.length, start]);

  const remove = useCallback((id: string) => { controllers.current.get(id)?.abort(); setPhotos((current) => current.filter((photo) => photo.id !== id)); }, []);
  const retry = useCallback((id: string) => { const photo = photos.find((item) => item.id === id); if (photo) start(id, { uri: photo.uri }); }, [photos, start]);
  const clear = useCallback(() => { controllers.current.forEach((controller) => controller.abort()); setPhotos([]); }, []);

  return {
    photos,
    add, remove, retry, clear,
    full: photos.length >= maxReturnPhotos,
    busy: photos.some((photo) => photo.status === 'uploading'),
    failed: photos.some((photo) => photo.status === 'error'),
    /** Why the first failed photo failed (the contract message for a bad type or size), to show next to the tiles. */
    failureReason: photos.find((photo) => photo.status === 'error')?.error,
    references: photos.flatMap((photo) => (photo.uploadId ? [{ uploadId: photo.uploadId }] : [])),
  };
}
