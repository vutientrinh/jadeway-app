import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { darkTokens, lightTokens } from '@/theme/tokens';
import { BrandBar } from './index';

let mockScheme: 'light' | 'dark' = 'dark';
jest.mock('@/theme/theme', () => {
  const actual = jest.requireActual('@/theme/theme');
  const tokens = jest.requireActual('@/theme/tokens');
  return { ...actual, useThemePreference: () => ({ ...actual.useThemePreference(), colorScheme: mockScheme }), useTokens: () => (mockScheme === 'dark' ? tokens.darkTokens : tokens.lightTokens) };
});
jest.mock('@/lib/session', () => ({ ...jest.requireActual('@/lib/session'), useAuth: () => ({ authenticated: false, initialized: true }) }));
jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api'), isDemoBackend: () => false }));

const luminance = (hex: string) => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return ((hi ?? 0) + 0.05) / ((lo ?? 0) + 0.05); };

describe('dark brand surfaces', () => {
  it('uses dark, low-glare fills with readable text in dark mode', () => {
    expect(luminance(darkTokens.brandBar)).toBeLessThan(0.05);
    expect(luminance(darkTokens.brandGradient[0])).toBeLessThan(0.05);
    expect(luminance(darkTokens.brandGradient[1])).toBeLessThan(0.08);
    expect(luminance(darkTokens.dealSurface)).toBeLessThan(0.05);
    expect(contrast(darkTokens.onBrand, darkTokens.brandBar)).toBeGreaterThanOrEqual(7);
    for (const stop of darkTokens.brandGradient) expect(contrast(darkTokens.onBrand, stop)).toBeGreaterThanOrEqual(7);
    expect(contrast(darkTokens.onDeal, darkTokens.dealSurface)).toBeGreaterThanOrEqual(7);
  });

  it('keeps the light look: solid teal bar, light text', () => {
    expect(lightTokens.brandBar).toBe(lightTokens.primary);
    expect(lightTokens.dealSurface).toBe(lightTokens.deal);
    expect(contrast(lightTokens.onBrand, lightTokens.brandBar)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([['dark', darkTokens.brandBar, StyleSheet.hairlineWidth], ['light', lightTokens.brandBar, 0]] as const)('BrandBar paints %s with the brandBar token', async (scheme, fill, border) => {
    mockScheme = scheme;
    const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
    const view = await render(<SafeAreaProvider initialMetrics={metrics}><BrandBar /></SafeAreaProvider>);
    // The bar is the first host View under the provider's wrapper.
    const wrapper = view.toJSON() as unknown as { children: { props: { style: never } }[] };
    expect(StyleSheet.flatten(wrapper.children[0]?.props.style)).toMatchObject({ backgroundColor: fill, borderBottomWidth: border });
  });
});
