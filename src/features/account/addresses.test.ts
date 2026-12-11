import { addressErrors, deviceKind, emptyAddressDraft } from './logic';
import { resolveCatalogSvg } from '@/ui/surfaces';

describe('addressErrors', () => {
  it('flags every empty field', () => {
    expect(Object.keys(addressErrors(emptyAddressDraft)).sort()).toEqual(['address', 'phone', 'recipient']);
  });
  it('accepts a valid Vietnamese address', () => {
    expect(addressErrors({ recipient: 'Nguyen An', phone: '0901 234 567', address: '12 Le Loi, Q1, HCMC', isDefault: false })).toEqual({});
  });
  it('rejects a short phone number', () => {
    expect(addressErrors({ recipient: 'An', phone: '090123', address: '12 Le Loi, Q1', isDefault: false }).phone).toBeTruthy();
  });
});

describe('deviceKind', () => {
  it.each([
    ['iPad Air', 'iOS', 'tablet'], ['Pixel 8', 'Android', 'phone'], ['This device', 'Mobile app', 'phone'],
    ['Chrome on Windows', 'Web', 'browser'], ['MacBook Pro', 'macOS', 'desktop'],
  ])('%s / %s -> %s', (device, platform, kind) => expect(deviceKind({ device, platform })).toBe(kind));
});

describe('resolveCatalogSvg', () => {
  const svg = '<svg><defs><linearGradient id="a"><stop stop-color="#fff"/></linearGradient><style>.wash{fill:#fff}</style></defs><ellipse class="wash"/><g class="ink"/></svg>';
  const out = resolveCatalogSvg(`data:image/svg+xml,${encodeURIComponent(svg)}`, '#111', '#eee');
  it('inlines class styles and gradient offsets', () => {
    expect(out).not.toContain('<style');
    expect(out).toContain('fill="#eee"');
    expect(out).toContain('stroke="#111"');
    expect(out).toContain('<stop offset="0" stop-color');
  });
});
