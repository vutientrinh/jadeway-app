import { act, renderHook } from '@testing-library/react-native';
import { uploadFile } from '@/lib/uploads';
import { useReturnPhotos } from './photos';

jest.mock('@/lib/uploads', () => ({ uploadFile: jest.fn() }));
const upload = jest.mocked(uploadFile);
const settle = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

beforeEach(() => upload.mockReset());

describe('useReturnPhotos', () => {
  it('uploads each pick with progress and exposes upload references when done', async () => {
    let report: (fraction: number) => void = () => undefined;
    let finish: (value: { uploadId: string; previewUrl: string }) => void = () => undefined;
    upload.mockImplementation((_purpose, _file, onProgress) => { report = onProgress!; return new Promise((resolve) => { finish = resolve; }); });
    const hook = await renderHook(() => useReturnPhotos());
    await act(async () => { hook.result.current.add([{ uri: 'file:///a.jpg', type: 'image/jpeg' }]); });
    expect(upload).toHaveBeenCalledWith('RETURN_PHOTO', { uri: 'file:///a.jpg', type: 'image/jpeg' }, expect.any(Function), expect.any(AbortSignal));
    expect(hook.result.current.busy).toBe(true);
    await act(async () => { report(0.4); });
    expect(hook.result.current.photos[0]).toMatchObject({ status: 'uploading', progress: 0.4 });
    await act(async () => { finish({ uploadId: 'u1', previewUrl: 'file:///a.jpg' }); });
    await settle();
    expect(hook.result.current.busy).toBe(false);
    expect(hook.result.current.references).toEqual([{ uploadId: 'u1' }]);
  });

  it('keeps at most five photos and ignores the rest of a pick', async () => {
    upload.mockResolvedValue({ uploadId: 'u', previewUrl: '' });
    const hook = await renderHook(() => useReturnPhotos());
    await act(async () => { hook.result.current.add(Array.from({ length: 7 }, (_, index) => ({ uri: `file:///${index}.jpg` }))); });
    expect(hook.result.current.photos).toHaveLength(5);
    expect(hook.result.current.full).toBe(true);
    expect(upload).toHaveBeenCalledTimes(5);
  });

  it('marks a failed upload, retries it, and removing aborts it', async () => {
    upload.mockRejectedValueOnce(new Error('Too many uploads. Try again in a minute.')).mockResolvedValueOnce({ uploadId: 'u2', previewUrl: '' });
    const hook = await renderHook(() => useReturnPhotos());
    await act(async () => { hook.result.current.add([{ uri: 'file:///a.jpg' }]); });
    await settle();
    expect(hook.result.current.failed).toBe(true);
    expect(hook.result.current.photos[0]?.error).toBe('Too many uploads. Try again in a minute.');
    expect(hook.result.current.failureReason).toBe('Too many uploads. Try again in a minute.');
    await act(async () => { hook.result.current.retry(hook.result.current.photos[0]!.id); });
    await settle();
    expect(hook.result.current.failed).toBe(false);
    expect(hook.result.current.references).toEqual([{ uploadId: 'u2' }]);
    await act(async () => { hook.result.current.remove(hook.result.current.photos[0]!.id); });
    expect(hook.result.current.photos).toHaveLength(0);
  });
});
