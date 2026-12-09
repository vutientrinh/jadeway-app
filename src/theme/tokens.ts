/**
 * Mobile design tokens — values from docs/design/DESIGN.md §2–§4 (same values as web `frontend/src/index.css`).
 * This file and `global.css` are the only places allowed to hold raw colour values.
 * Components read tokens through `useTokens()` (`@/theme/theme`) and never hard-code hex.
 */
import { Platform, type TextStyle, type ViewStyle } from 'react-native';

export const lightTokens = {
  background: '#f6fbfb',
  card: '#fdfefe',
  surfaceRaised: '#ffffff',
  muted: '#eaf2f2',
  foreground: '#132124',
  cardForeground: '#132124',
  mutedForeground: '#4d5e63',
  border: '#d1dcdc',
  input: '#798a8c',
  primary: '#006967',
  primaryForeground: '#f9fdfc',
  /** Brand gradient stops (135°): hero, auth, onboarding and splash only (DESIGN.md §8). Text on it = `primaryForeground`. */
  brandGradient: ['#006967', '#007d90'] as readonly [string, string],
  /** Brand bar fill and the text/icons on it and on the brand gradient. Light = solid teal; dark = a raised dark surface (a bright teal block glares on dark screens). */
  brandBar: '#006967',
  onBrand: '#f9fdfc',
  /** Fill of a deal banner and its text. Dark uses the muted deal tint instead of a bright pink block. */
  dealSurface: '#c32e53',
  onDeal: '#f9fdfc',
  ring: '#008384',
  deal: '#c32e53',
  dealMuted: '#ffe7e9',
  success: '#217541',
  warning: '#945f0e',
  destructive: '#ba2b28',
  /** Text/icons on a filled destructive surface (5.9:1 light, 7.1:1 dark). */
  destructiveForeground: '#f9fdfc',
  /** Modal backdrop behind sheets and dialogs. */
  scrim: 'rgba(19, 33, 36, 0.4)',
  statusPending: '#945f0e',
  statusProcessing: '#006967',
  statusCompleted: '#217541',
  statusFailed: '#ba2b28',
  statusRefunded: '#754481',
  /** DESIGN.md §4.1 controls v3: input / select / secondary-button fill. */
  field: '#ffffff',
  /** Resting border of secondary buttons and segmented controls. */
  controlBorder: '#c3d0d1',
  /** Resting border of inputs, selects and textareas (2.1:1 on `field`). */
  fieldBorder: '#a3b4b5',
  controlBorderHover: '#798a8c',
  primaryHover: '#005b59',
  /** Pressed fill of the primary button (replaces hover on touch). */
  primaryActive: '#004f4d',
  /** `primary` 10% over `field`: soft button / selected tab fill. */
  primarySoft: '#e6f0f0',
  /** `ring` glow alpha for focus (35% light, 45% dark); the same alpha is used for the error glow. */
  focusAlpha: 0.35,
  /** Resting lift of fields and secondary buttons; dark has none. */
  shadowXs: '0 1px 2px rgba(19, 33, 36, 0.08)',
  /** @deprecated use `radius.md` (or `radius.lg` for cards). Kept so existing screens keep compiling. */
  radius: 10,
};

export type ThemeTokens = typeof lightTokens;
export type ColorToken = { [K in keyof ThemeTokens]: ThemeTokens[K] extends string ? K : never }[keyof ThemeTokens];

export const darkTokens: ThemeTokens = {
  background: '#0c1416',
  card: '#131c1f',
  surfaceRaised: '#1a2528',
  muted: '#1e2a2d',
  foreground: '#e9f0f0',
  cardForeground: '#e9f0f0',
  mutedForeground: '#a5b5b6',
  border: '#313f41',
  input: '#5f6f72',
  primary: '#5dc9c0',
  primaryForeground: '#031a1b',
  // Deep teal (low chroma, designed for dark): light text sits on it at > 9:1; the bright web stops would glare.
  brandGradient: ['#0f3d3f', '#0f4a56'],
  brandBar: '#1a2528',
  onBrand: '#e9f0f0',
  dealSurface: '#472026',
  onDeal: '#f6e7e9',
  ring: '#5dc9c0',
  deal: '#ef8191',
  dealMuted: '#472026',
  success: '#75ca8e',
  warning: '#eabc6e',
  destructive: '#f3827a',
  destructiveForeground: '#031a1b',
  scrim: 'rgba(0, 0, 0, 0.6)',
  statusPending: '#eabc6e',
  statusProcessing: '#5dc9c0',
  statusCompleted: '#75ca8e',
  statusFailed: '#f3827a',
  statusRefunded: '#c89cd2',
  field: '#101a1c',
  controlBorder: '#3b4a4d',
  fieldBorder: '#46575a',
  controlBorderHover: '#5f6f72',
  primaryHover: '#78d4cc',
  primaryActive: '#4ab8af',
  primarySoft: '#182c2c',
  focusAlpha: 0.45,
  shadowXs: '0 0 0 0 transparent',
  radius: 10,
};

/** Radius by hierarchy (v3): sm 6 = badges/checkboxes/menu items, md 10 = buttons/inputs/menus, lg 16 = cards/sheets/images, full = avatars/pills. */
export const radius = { sm: 6, md: 10, lg: 16, full: 999 } as const;

/** 4-based spacing scale. */
export const space = { 0: 0, 0.5: 2, 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40, 12: 48, 16: 64 } as const;

/** Minimum touch target (Material 48 dp, also clears iOS 44 pt). */
export const touchTarget = 48;

/** Be Vietnam Pro families (one family per weight on native). Body text stays on the platform font. */
export const fontFamily = {
  display: 'BeVietnamPro_700Bold',
  title: 'BeVietnamPro_600SemiBold',
  money: 'BeVietnamPro_600SemiBold',
  medium: 'BeVietnamPro_500Medium',
  mono: Platform.select({ ios: 'Menlo', default: 'monospace' }),
} as const;

export type TypeToken = 'display' | 'h1' | 'h2' | 'h3' | 'body' | 'small' | 'caption';

/**
 * Type scale (mobile pt column of DESIGN.md §3). Headings carry their Be Vietnam Pro family; body/small stay on
 * the platform font. Never combine these families with `fontWeight` (the family already is the weight).
 */
export const type: Record<TypeToken, TextStyle> = {
  display: { fontFamily: fontFamily.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.68 },
  h1: { fontFamily: fontFamily.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.42 },
  h2: { fontFamily: fontFamily.title, fontSize: 22, lineHeight: 27, letterSpacing: -0.22 },
  h3: { fontFamily: fontFamily.title, fontSize: 18, lineHeight: 23 },
  body: { fontSize: 16, lineHeight: 24 },
  small: { fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fontFamily.medium, fontSize: 12, lineHeight: 17, letterSpacing: 0.12 },
};

/** Motion durations in ms (DESIGN.md §5). */
/**
 * Motion tokens (DESIGN.md §5). `fast` press/toggles, `base` menus/toasts/tab content, `slow` sheets/dialogs/pages,
 * `hero` success moments only (600–900 ms). Nothing else may exceed `slow`. Loops (skeleton shimmer) are the one exception.
 * `enter`/`exit`/`sheet`/`celebrate`/`indicator` are older names kept for existing callers.
 */
export const motion = {
  fast: 120, base: 200, slow: 320, hero: 700,
  /** Delay between list items entering (ms) and the number of items that stagger; the rest appear together. */
  stagger: 30, staggerMax: 8,
  enter: 200, exit: 120, sheet: 320, celebrate: 700, indicator: 200,
} as const;

/** Spring for sheets and the badge bump: quick, no visible overshoot beyond a hair. */
export const spring = { damping: 22, stiffness: 260, mass: 1 } as const;

/**
 * Elevation: 0 = border only (default), 1 = popover/menu, 2 = sheet/dialog. Dark mode has no shadows.
 */
export function elevation(level: 0 | 1 | 2, scheme: 'light' | 'dark'): ViewStyle {
  if (level === 0 || scheme === 'dark') return {};
  return level === 1
    ? { boxShadow: '0 4px 16px rgba(19, 33, 36, 0.10)' }
    : { boxShadow: '0 12px 32px rgba(19, 33, 36, 0.16)' };
}

/**
 * Focus / error glow (DESIGN.md §4.1 v3.2): a soft 4 px blur along the border, 0 spread, never a solid band.
 * `boxShadow` is used (not `elevation`), so Android draws no grey drop shadow.
 */
export function glow(color: string, tokens: ThemeTokens): string {
  return `0 0 4px ${withAlpha(color, tokens.focusAlpha)}`;
}

/** sRGB mix of two `#rrggbb` colours: `weight` of `first`, the rest `second`. */
export function mixColor(first: string, second: string, weight: number): string {
  const channel = (color: string, offset: number) => parseInt(color.slice(offset, offset + 2), 16);
  return `#${[1, 3, 5].map((offset) => Math.round(channel(first, offset) * weight + channel(second, offset) * (1 - weight)).toString(16).padStart(2, '0')).join('')}`;
}

/** `withAlpha(tokens.primary, 0.1)` → `rgba(0, 105, 103, 0.1)`. Accepts `#rgb` or `#rrggbb`. */
export function withAlpha(color: string, alpha: number): string {
  const hex = color.replace('#', '');
  const full = hex.length === 3 ? hex.split('').map((digit) => digit + digit).join('') : hex;
  if (!/^[0-9a-f]{6}$/i.test(full)) return color;
  const [r, g, b] = [0, 2, 4].map((offset) => parseInt(full.slice(offset, offset + 2), 16));
  const clamped = Math.min(1, Math.max(0, alpha));
  return `rgba(${r}, ${g}, ${b}, ${clamped})`;
}
