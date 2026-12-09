import { useId, type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { brand } from '@/config/brand';
import { isDemoBackend } from '@/lib/api';
import { formatBadgeCount } from '@/lib/badge';
import { useUnreadNotificationCount } from '@/lib/notifications';
import { useAuth } from '@/lib/session';
import { useThemePreference, useTokens } from '@/theme/theme';
import { fontFamily, touchTarget, type, withAlpha } from '@/theme/tokens';
import { IconButton, PressableScale } from './index';

/**
 * The logo mark on its 512 grid: a bag handle on the bag's top edge (= the J's bar) and a J ending in a ledger tick.
 * Geometry must match `docs/design/brand/logo.svg` and `scripts/build-app-icons.mjs`.
 */
export function BrandMark({ size = 28, tone = 'default' }: { size?: number; tone?: 'default' | 'onPrimary' }) {
  const tokens = useTokens();
  return <Svg width={size} height={size} viewBox="0 0 512 512">
    <Rect width={512} height={512} rx={113} fill={tone === 'onPrimary' ? tokens.primaryForeground : tokens.primary} />
    <G fill="none" stroke={tone === 'onPrimary' ? tokens.primary : tokens.primaryForeground} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M214 204V162a46 46 0 0 1 92 0v42" strokeWidth={34} />
      <Path d="M168 208H344" strokeWidth={44} />
      <Path d="M306 208V302L222 386L156 320" strokeWidth={44} />
    </G>
  </Svg>;
}

/** Mark + name in Be Vietnam Pro 700, −0.02em. Used on onboarding and auth. */
export function Wordmark() {
  const tokens = useTokens();
  return <View accessible accessibilityRole="image" accessibilityLabel={brand.name} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
    <BrandMark size={28} />
    <Text style={{ color: tokens.foreground, fontFamily: fontFamily.display, fontSize: 19, letterSpacing: -0.38 }}>{brand.name}</Text>
  </View>;
}

/**
 * The brand gradient (135°) behind its children. Only for the hero, auth, onboarding and splash (DESIGN.md §8).
 * Put `primaryForeground` text on it. `style` sets the box (radius, padding, size).
 */
export function BrandGradient({ children, style }: { children?: ReactNode; style?: StyleProp<ViewStyle> }) {
  const tokens = useTokens();
  const id = `brand-gradient-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [from, to] = tokens.brandGradient;
  return <View style={[{ overflow: 'hidden', backgroundColor: from }, style]}>
    <Svg pointerEvents="none" width="100%" height="100%" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
    {children}
  </View>;
}

/** Unread dot count for the default bell; split out so `BrandBar` with a custom `right` never fetches. */
function NotificationBell() {
  const router = useRouter();
  const tokens = useTokens();
  const badge = formatBadgeCount(useUnreadNotificationCount());
  return <IconButton icon="Bell" accessibilityLabel="Notifications" color={tokens.onBrand} badge={badge} onPress={() => router.push('/notifications')} />;
}

/**
 * Brand bar for tab roots (Home, Wallet, Cart, Me): 44 pt + the top safe-area inset painted in `brandBar` (solid teal in
 * light; a raised dark surface with a hairline in dark, so it does not glare).
 * Left: mark + name (+ "Demo" pill on the mock server), tap goes Home. Right: the bell (signed-in only) unless `right` is given.
 * Use it as `<Screen topBar={<BrandBar />}>`; never on pushed screens.
 */
export function BrandBar({ onHome, right }: { onHome?: () => void; right?: ReactNode }) {
  const router = useRouter();
  const tokens = useTokens();
  const auth = useAuth();
  const insets = useSafeAreaInsets();
  const { colorScheme } = useThemePreference();
  const dark = colorScheme === 'dark';
  const demo = isDemoBackend();
  return <View style={{ backgroundColor: tokens.brandBar, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right, borderBottomWidth: dark ? StyleSheet.hairlineWidth : 0, borderBottomColor: tokens.border }}>
    <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 16, paddingRight: 4 }}>
      <PressableScale scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`${brand.name}, go to Home`} onPress={onHome ?? (() => router.navigate('/'))}
        style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: 8, paddingRight: 8 }}>
        <BrandMark size={24} tone={dark ? 'default' : 'onPrimary'} />
        <Text style={{ color: tokens.onBrand, fontFamily: fontFamily.display, fontSize: 17, letterSpacing: -0.34 }}>{brand.name}</Text>
        {demo ? <View style={{ paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, backgroundColor: withAlpha(tokens.onBrand, 0.2) }}>
          <Text style={[type.caption, { color: tokens.onBrand }]}>Demo</Text>
        </View> : null}
      </PressableScale>
      {right ?? (auth.authenticated ? <NotificationBell /> : null)}
    </View>
  </View>;
}
