import { apiRequest, ApiError } from './api';
import { acceptList, resolveUploadUrl, UPLOAD_LIMITS, uploadFile, validateFile } from './uploads';

jest.mock('./api', () => ({
  ...jest.requireActual('./api'),
  API_BASE_URL: 'http://192.168.1.5:4010/api',
  apiRequest: jest.fn(),
}));

const MB = 1024 * 1024;

describe('validateFile (uploads contract §2)', () => {
  it('accepts the listed types within the size limit', () => {
    expect(validateFile('RETURN_PHOTO', { type: 'image/jpeg', size: 5 * MB })).toBeUndefined();
    expect(validateFile('PRODUCT_VIDEO', { type: 'video/mp4', size: 50 * MB })).toBeUndefined();
    expect(validateFile('SELLER_DOCUMENT', { type: 'application/pdf', size: 10 * MB })).toBeUndefined();
  });
  it('rejects other types and oversize files with the contract message', () => {
    expect(validateFile('RETURN_PHOTO', { type: 'image/gif', size: 100 })).toBe('Images must be JPG, PNG or WebP, up to 5 MB.');
    expect(validateFile('RETURN_PHOTO', { type: 'image/png', size: 5 * MB + 1 })).toBe('Images must be JPG, PNG or WebP, up to 5 MB.');
    expect(validateFile('RETURN_PHOTO', { type: undefined, size: 100 })).toBeTruthy();
    expect(validateFile('PRODUCT_VIDEO', { type: 'video/quicktime', size: 100 })).toBe('Videos must be MP4, up to 50 MB.');
    expect(validateFile('RETURN_PHOTO', { type: 'image/png', size: 0 })).toBeTruthy();
  });
  it('keeps the one limits table (counts and accept list)', () => {
    expect(UPLOAD_LIMITS.RETURN_PHOTO.maxCount).toBe(5);
    expect(UPLOAD_LIMITS.PRODUCT_IMAGE.maxCount).toBe(9);
    expect(acceptList('RETURN_PHOTO')).toBe('image/jpeg, image/png, image/webp');
  });
});

describe('resolveUploadUrl', () => {
  it('prefixes a relative mock URL with the API host and keeps a storage URL as is', () => {
    expect(resolveUploadUrl('/api/_mock/uploads/u1', 'http://192.168.1.5:4010/api')).toBe('http://192.168.1.5:4010/api/_mock/uploads/u1');
    expect(resolveUploadUrl('https://minio.example/bucket/key?sig=1', 'http://x/api')).toBe('https://minio.example/bucket/key?sig=1');
  });
});

class FakeXhr {
  static last: FakeXhr;
  headers: Record<string, string> = {};
  method = ''; url = ''; body: unknown; status = 200;
  upload: { onprogress?: (event: { lengthComputable: boolean; loaded: number; total: number }) => void } = {};
  onload?: () => void; onerror?: () => void; onabort?: () => void;
  constructor() { FakeXhr.last = this; }
  open(method: string, url: string) { this.method = method; this.url = url; }
  setRequestHeader(key: string, value: string) { this.headers[key] = value; }
  send(body: unknown) { this.body = body; this.upload.onprogress?.({ lengthComputable: true, loaded: 5, total: 10 }); queueMicrotask(() => this.onload?.()); }
  abort() { this.onabort?.(); }
}

describe('uploadFile', () => {
  const realFetch = globalThis.fetch;
  const realXhr = globalThis.XMLHttpRequest;
  beforeEach(() => {
    globalThis.XMLHttpRequest = FakeXhr as never;
    globalThis.fetch = jest.fn(async () => ({ blob: async () => ({ size: 1000, type: 'image/jpeg' }) })) as never;
    jest.mocked(apiRequest).mockReset();
  });
  afterEach(() => { globalThis.fetch = realFetch; globalThis.XMLHttpRequest = realXhr; });

  it('presigns, PUTs exactly the returned headers (no Authorization) and reports progress', async () => {
    jest.mocked(apiRequest).mockResolvedValue({ uploadId: 'u1', objectKey: 'k', uploadUrl: '/api/_mock/uploads/u1', method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, expiresAt: '' });
    const progress: number[] = [];
    const result = await uploadFile('RETURN_PHOTO', { uri: 'file:///cache/IMG_1.jpg', name: 'IMG_1.jpg' }, (fraction) => progress.push(fraction));
    expect(result).toEqual({ uploadId: 'u1', previewUrl: 'file:///cache/IMG_1.jpg' });
    expect(JSON.parse(jest.mocked(apiRequest).mock.calls[0]![1]!.body as string)).toEqual({ purpose: 'RETURN_PHOTO', contentType: 'image/jpeg', size: 1000, fileName: 'IMG_1.jpg' });
    expect(FakeXhr.last.method).toBe('PUT');
    expect(FakeXhr.last.url).toBe('http://192.168.1.5:4010/api/_mock/uploads/u1');
    expect(FakeXhr.last.headers).toEqual({ 'Content-Type': 'image/jpeg' });
    expect(progress).toEqual([0.5, 1]);
  });

  it('stops before presign when the file breaks the limits', async () => {
    globalThis.fetch = jest.fn(async () => ({ blob: async () => ({ size: 6 * MB, type: 'image/png' }) })) as never;
    await expect(uploadFile('RETURN_PHOTO', { uri: 'file:///big.png' })).rejects.toThrow('Images must be JPG, PNG or WebP, up to 5 MB.');
    expect(apiRequest).not.toHaveBeenCalled();
  });

  it('shows the server detail when presign is refused', async () => {
    jest.mocked(apiRequest).mockRejectedValue(new ApiError(429, { detail: 'Too many uploads. Try again in a minute.' }));
    await expect(uploadFile('RETURN_PHOTO', { uri: 'file:///a.jpg', type: 'image/jpeg' })).rejects.toThrow('Too many uploads. Try again in a minute.');
  });

  it('fails with a readable line when the PUT fails', async () => {
    jest.mocked(apiRequest).mockResolvedValue({ uploadId: 'u1', objectKey: 'k', uploadUrl: '/x', method: 'PUT', headers: {}, expiresAt: '' });
    jest.spyOn(FakeXhr.prototype, 'send').mockImplementation(function (this: FakeXhr) { queueMicrotask(() => this.onerror?.()); });
    await expect(uploadFile('RETURN_PHOTO', { uri: 'file:///a.jpg', type: 'image/jpeg' })).rejects.toThrow('Could not upload the file');
    jest.restoreAllMocks();
  });
});
