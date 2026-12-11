import { Children, Fragment, isValidElement, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { onlineManager } from '@tanstack/react-query';
import { Animated, Modal, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useThemePreference, useTokens } from '@/theme/theme';
import { elevation, fontFamily, motion, radius, spring, touchTarget, type, withAlpha, type ThemeTokens, type TypeToken } from '@/theme/tokens';
import { formatMoneyParts, MINUS, MONEY_GAP } from '@/lib/money';
import { useReducedMotion } from '@/lib/motion';
import { Button, IconButton, MenuItem, MenuPanel, MenuDivider, PressableScale } from './controls';
import { Icon, type IconName } from './icon';
import { Illustration, type IllustrationName } from './illustration';
import { exitEasing, standardEasing, useCountUp } from './motion';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export { Icon, type IconName } from './icon';
export { OtpInput, type OtpInputHandle } from './otp';
export { BottomBar, CatalogImage } from './surfaces';
export { ContactChips, InfoCard, type InfoItem } from './info';
export { BrandBar, BrandGradient, BrandMark, Wordmark } from './brand';
export { CampaignStrip } from './campaign-strip';
export { Bump, Entering, exitEasing, standardEasing, useCountUp } from './motion';
export { Illustration, illustrationNames, type IllustrationName } from './illustration';
export { useTokens } from '@/theme/theme';
export { Button, Checkbox, FieldFrame, IconButton, MenuDivider, MenuItem, MenuPanel, PressableScale, Radio, SegmentedControl, SegmentedTabs, SelectField, Switch, Textarea, TextField, variantStyle, type ButtonVariant } from './controls';

// ---------------------------------------------------------------------------------------------------------------
// Text

type TextTone = 'default' | 'muted' | 'primary' | 'success' | 'warning' | 'destructive' | 'deal';

function toneColor(tokens: ThemeTokens, tone: TextTone): string {
  return { default: tokens.foreground, muted: tokens.mutedForeground, primary: tokens.primary, success: tokens.success, warning: tokens.warning, destructive: tokens.destructive, deal: tokens.deal }[tone];
}

/** Text on the type scale (DESIGN.md §3). `display/h1/h2/h3/caption` use Be Vietnam Pro; body/small use the platform font. */
export function AppText({ variant = 'body', tone = 'default', style, ...props }: TextProps & { variant?: TypeToken; tone?: TextTone }) {
  const tokens = useTokens();
  return <Text {...props} style={[type[variant], { color: toneColor(tokens, tone) }, style]} />;
}

// ---------------------------------------------------------------------------------------------------------------
// Layout

/**
 * Safe-area page. `topBar` (a `BrandBar`) renders above the offline banner and paints the top inset itself. `edges` defaults to all four; with a `BottomBar` inside, pass `['top', 'left', 'right']` (or keep the
 * bar as a sibling of `Screen`) so the bottom inset is applied once.
 */
export function Screen({ children, refreshing, onRefresh, scroll = true, style, edges, topBar }: { children: ReactNode; topBar?: ReactNode; refreshing?: boolean; onRefresh?: () => void; scroll?: boolean; style?: ViewStyle; edges?: readonly Edge[] }) {
  const tokens = useTokens();
  const content = scroll
    ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[{ padding: 16, flexGrow: 1 }, style]} refreshControl={onRefresh ? <RefreshControl refreshing={Boolean(refreshing)} onRefresh={onRefresh} tintColor={tokens.primary} colors={[tokens.primary]} /> : undefined}>{children}</ScrollView>
    : <View style={[{ flex: 1, padding: 16 }, style]}>{children}</View>;
  const online = useOnline();
  // With a `topBar` (BrandBar) the bar paints the top inset itself, so the `top` edge is dropped.
  const resolvedEdges = topBar ? (edges ?? ['top', 'right', 'bottom', 'left']).filter((edge) => edge !== 'top') : edges;
  return <SafeAreaView edges={resolvedEdges} style={{ flex: 1, backgroundColor: tokens.background }}>{topBar}<OfflineBanner visible={!online} />{content}</SafeAreaView>;
}

/** Live connectivity from React Query's `onlineManager` (NetInfo feeds it in `@/lib/query-client`). */
export function useOnline() {
  return useSyncExternalStore(onlineManager.subscribe, () => onlineManager.isOnline(), () => true);
}

/**
 * Screen header. Two styles, used the same way on every screen:
 * - `large` for tab roots (Home, Wallet, Cart, Me) and My orders: h1 title, no divider.
 * - default (compact) for pushed screens: back button + h3 title + hairline divider.
 * `right` takes `IconButton`s (bell, share, filter); they sit 12 pt closer to the edge so their glyph lines up with the 16 pt margin.
 * Any other child (a text `Button`, a `Checkbox`) keeps the full 16 pt margin. `onBack` without a handler falls back to `router.back()`.
 */
/** True when every child of `right` is an `IconButton` (which carries its own 12 pt padding). */
function onlyIconButtons(node: ReactNode): boolean {
  const children = Children.toArray(node);
  return children.length > 0 && children.every((child) => isValidElement(child) && (child.type === IconButton || (child.type === Fragment && onlyIconButtons((child.props as { children?: ReactNode }).children))));
}

export function AppHeader({ title, subtitle, onBack, right, large = false }: { title: string; subtitle?: string; onBack?: (() => void) | true; right?: ReactNode; large?: boolean }) {
  const router = useRouter();
  const tokens = useTokens();
  const back = onBack === true ? () => (router.canGoBack() ? router.back() : router.replace('/')) : onBack;
  return <View style={{ minHeight: large ? 64 : 56, paddingTop: large ? 8 : 0, flexDirection: 'row', alignItems: 'center', gap: 4, borderBottomWidth: large ? 0 : StyleSheet.hairlineWidth, borderBottomColor: tokens.border }}>
    {back ? <IconButton icon="ChevronLeft" accessibilityLabel="Go back" onPress={back} style={{ marginLeft: -12 }} /> : null}
    <View style={{ flex: 1 }}><Text accessibilityRole="header" numberOfLines={1} style={[large ? type.h1 : type.h3, { color: tokens.foreground }]}>{title}</Text>{subtitle ? <Text numberOfLines={1} style={[type.small, { color: tokens.mutedForeground }]}>{subtitle}</Text> : null}</View>
    {right ? <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 0, marginRight: onlyIconButtons(right) ? -12 : 0 }}>{right}</View> : null}
  </View>;
}

/** Section title with an optional trailing link ("See all"), 48 pt tall. Use above lists, strips and grids. */
export function SectionHeader({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  const tokens = useTokens();
  return <View style={{ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
    <Text accessibilityRole="header" numberOfLines={1} style={[type.h3, { color: tokens.foreground, flex: 1 }]}>{title}</Text>
    {actionLabel && onAction ? <Pressable accessibilityRole="link" onPress={onAction} hitSlop={8} style={({ pressed }) => ({ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: 2, opacity: pressed ? 0.6 : 1 })}>
      <Text style={[type.small, { color: tokens.primary, fontFamily: fontFamily.title }]}>{actionLabel}</Text>
      <Icon name="ChevronRight" size={16} color={tokens.primary} />
    </Pressable> : null}
  </View>;
}

/** Show/hide toggle for password fields; pass as `TextField` `trailing`. */
export function PasswordToggle({ visible, onToggle }: { visible: boolean; onToggle: () => void }) {
  const tokens = useTokens();
  return <Pressable accessibilityRole="button" accessibilityLabel={visible ? 'Hide password' : 'Show password'} onPress={onToggle} style={{ width: touchTarget, height: touchTarget, alignItems: 'center', justifyContent: 'center' }}>
    <Icon name={visible ? 'EyeOff' : 'Eye'} size={20} color={tokens.mutedForeground} />
  </Pressable>;
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const tokens = useTokens();
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: tokens.border, marginLeft: inset }} />;
}

// ---------------------------------------------------------------------------------------------------------------
// Controls

// ---------------------------------------------------------------------------------------------------------------
// Money — the signature (DESIGN.md §1: ledger numerals)

type MoneyTone = 'default' | 'muted' | 'success' | 'deal';

function readableAmount(negative: boolean, number: string, currency: string) {
  const [whole = '0', fraction] = number.split(',');
  const spoken = `${whole.replaceAll('.', ',')}${fraction ? `.${fraction}` : ''}`;
  return `${negative ? 'minus ' : ''}${spoken} ${currency === 'VND' ? 'dong' : currency}`;
}

/**
 * Every money amount goes through this component. Semibold Be Vietnam Pro with tabular figures, the currency mark
 * smaller and muted after the number, U+2212 for outgoing, `+` and success colour for incoming.
 *
 * - `size`: type token (`display` for balances/checkout total, `small` in dense rows). Default `body`.
 * - `direction`: `in` → `+` and success colour; `out` → `−` in foreground. Negative amounts always get `−`.
 * - `tone`: `deal` for sale prices (shopping only), `muted` for secondary amounts. `strike` for the struck price.
 * - `style` styles the number (e.g. `color` on a primary surface); the mark follows its size and colour.
 */
export function Money(props: MoneyProps) {
  const { countUp, ...rest } = props;
  return countUp ? <CountUpMoney {...rest} countUp={countUp} /> : <MoneyView {...rest} />;
}

type MoneyProps = {
  amount: string; currency?: string; size?: TypeToken; direction?: 'in' | 'out'; tone?: MoneyTone; strike?: boolean;
  style?: StyleProp<TextStyle>; numberOfLines?: number; accessibilityLabel?: string;
  /** Animate changes of `amount` (balance, totals): counts to the new value in 320 ms; the final value at once with reduce motion. `'first'` also counts up on mount. */
  countUp?: boolean | 'first';
  /** @deprecated ignored: amounts always use the ledger format (`1.250.000 ₫`). */
  locale?: string;
};

function CountUpMoney({ amount, countUp, accessibilityLabel, ...rest }: MoneyProps) {
  const shown = useCountUp(amount, { animateFirst: countUp === 'first' });
  // The spoken label always names the final amount, never an intermediate frame.
  return <MoneyView {...rest} amount={shown} accessibilityLabel={accessibilityLabel ?? (shown === amount ? undefined : spokenAmount(amount, rest.currency, rest.direction))} />;
}

function spokenAmount(amount: string, currency = 'VND', direction?: 'in' | 'out') {
  try { const parts = formatMoneyParts(amount, currency); return readableAmount(parts.negative || (direction === 'out' && !parts.zero), parts.number, currency); } catch { return undefined; }
}

function MoneyView({ amount, currency = 'VND', size = 'body', direction, tone, strike = false, style, numberOfLines = 1, accessibilityLabel }: Omit<MoneyProps, 'countUp'>) {
  const tokens = useTokens();
  const parts = useMemo(() => { try { return formatMoneyParts(amount, currency); } catch { return null; } }, [amount, currency]);
  const flat = StyleSheet.flatten(style) ?? {};
  const { fontWeight: _ignoredWeight, ...numberStyle } = flat;
  const base = type[size];
  const fontSize = numberStyle.fontSize ?? base.fontSize ?? 16;
  const lineHeight = numberStyle.lineHeight ?? (numberStyle.fontSize ? Math.round(fontSize * 1.25) : base.lineHeight);
  const effectiveTone: MoneyTone = tone ?? (strike ? 'muted' : direction === 'in' && !parts?.negative ? 'success' : 'default');
  const color = numberStyle.color ?? { default: tokens.foreground, muted: tokens.mutedForeground, success: tokens.success, deal: tokens.deal }[effectiveTone];
  const symbolColor = numberStyle.color ?? (effectiveTone === 'default' ? tokens.mutedForeground : color);
  if (!parts) return <Text style={[{ fontSize, color: tokens.mutedForeground }, numberStyle]}>—</Text>;
  const negative = parts.negative || (direction === 'out' && !parts.zero);
  const sign = negative ? MINUS : direction === 'in' && !parts.zero ? '+' : '';
  return <Text numberOfLines={numberOfLines} accessibilityLabel={accessibilityLabel ?? readableAmount(negative, parts.number, currency)}
    style={[{ fontFamily: fontFamily.money, fontSize, lineHeight, letterSpacing: size === 'display' ? -0.5 : 0, fontVariant: ['tabular-nums'], textDecorationLine: strike ? 'line-through' : 'none' }, numberStyle, { color }]}>
    {sign}{parts.number}{MONEY_GAP}<Text style={{ fontSize: Math.round(fontSize * 0.7), color: symbolColor }}>{parts.symbol}</Text>
  </Text>;
}

// ---------------------------------------------------------------------------------------------------------------
// Status

type StatusTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'refunded';
const statusMap: Record<string, { tone: StatusTone; icon: IconName; label?: string }> = {
  COMPLETED: { tone: 'success', icon: 'Check' }, LIVE: { tone: 'success', icon: 'Check' }, APPROVED: { tone: 'success', icon: 'Check' }, PAID: { tone: 'success', icon: 'Check' }, PUBLISHED: { tone: 'success', icon: 'Check' }, CONFIRMED: { tone: 'success', icon: 'Check' }, PACKED: { tone: 'success', icon: 'Package' }, DELIVERED: { tone: 'success', icon: 'PackageCheck' }, SUCCEEDED: { tone: 'success', icon: 'Check' }, VERIFIED: { tone: 'success', icon: 'ShieldCheck' },
  PENDING: { tone: 'warning', icon: 'Clock' }, PENDING_PAYMENT: { tone: 'warning', icon: 'Clock' }, CREATED: { tone: 'warning', icon: 'Clock' }, REQUIRES_ACTION: { tone: 'warning', icon: 'CircleExclamationPoint' }, RETURN_REQUESTED: { tone: 'warning', icon: 'Undo2' }, UNDER_REVIEW: { tone: 'warning', icon: 'Clock' }, PENDING_REVIEW: { tone: 'warning', icon: 'Clock' }, EXPIRED: { tone: 'warning', icon: 'Clock' },
  FAILED: { tone: 'danger', icon: 'CircleX' }, PAYMENT_FAILED: { tone: 'danger', icon: 'CircleX' }, DELIVERY_FAILED: { tone: 'danger', icon: 'CircleX' }, DECLINED: { tone: 'danger', icon: 'CircleX' }, REJECTED: { tone: 'danger', icon: 'CircleX' },
  PROCESSING: { tone: 'info', icon: 'LoaderCircle' }, PAYMENT_PROCESSING: { tone: 'info', icon: 'LoaderCircle' }, SHIPPED: { tone: 'info', icon: 'Truck' }, IN_TRANSIT: { tone: 'info', icon: 'Truck' }, OUT_FOR_DELIVERY: { tone: 'info', icon: 'Truck' }, LABEL_CREATED: { tone: 'info', icon: 'Tag' },
  DRAFT: { tone: 'neutral', icon: 'Circle' }, HIDDEN: { tone: 'neutral', icon: 'EyeOff' }, REFUNDED: { tone: 'refunded', icon: 'Undo2' }, RETURNED: { tone: 'refunded', icon: 'Undo2' }, CANCELLED: { tone: 'neutral', icon: 'Ban' },
};
const toneLabel: Record<StatusTone, string> = { success: 'done', warning: 'needs attention', danger: 'failed', info: 'in progress', neutral: 'inactive', refunded: 'refunded' };

/** Status = icon + label, never colour alone. `icon` takes a Lucide icon name. */
export function StatusBadge({ status, tone, icon, label }: { status: string; tone?: StatusTone; icon?: IconName; label?: string }) {
  const tokens = useTokens();
  const normalized = status.trim().toUpperCase();
  const mapped = statusMap[normalized] ?? { tone: normalized.includes('FAIL') ? 'danger' as const : normalized.includes('PROCESS') ? 'info' as const : 'neutral' as const, icon: 'Circle' as const };
  const finalTone = tone ?? mapped.tone;
  const color = { success: tokens.success, warning: tokens.warning, danger: tokens.destructive, info: tokens.primary, neutral: tokens.mutedForeground, refunded: tokens.statusRefunded }[finalTone];
  const humanLabel = label ?? mapped.label ?? normalized.toLowerCase().replaceAll('_', ' ').replace(/^./, (character) => character.toUpperCase());
  return <View accessible accessibilityLabel={`${humanLabel}, ${toneLabel[finalTone]}`} style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: radius.sm, backgroundColor: withAlpha(color, 0.12), paddingHorizontal: 8, paddingVertical: 3 }}>
    <Icon name={icon ?? mapped.icon} size={14} strokeWidth={2.25} color={color} />
    <Text numberOfLines={1} style={[type.caption, { color }]}>{humanLabel}</Text>
  </View>;
}

// ---------------------------------------------------------------------------------------------------------------
// Surfaces & lists

/** A unit you can pick up or act on (product, address, payment method). Elevation 0: border only, radius lg. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const tokens = useTokens();
  return <View style={[{ padding: 16, backgroundColor: tokens.card, borderWidth: StyleSheet.hairlineWidth, borderColor: tokens.border, borderRadius: radius.lg }, style]}>{children}</View>;
}

/**
 * Full-bleed list row with a divider. `chevron` marks rows that navigate.
 * - `inset`: adds 16 pt side padding, for rows inside a `ListGroup` (edge-to-edge block).
 * - Long title/subtitle wrap inside the middle column; `leading` and `trailing` never shrink, so a time or amount is never cut off.
 * - `dividerInset`: indents the divider so it starts under the text, not under the leading icon.
 * - `destructive`: title in the destructive colour (e.g. "Sign out" row that opens a confirm sheet).
 */
export function ListItem({ title, subtitle, leading, trailing, onPress, chevron = false, divider = true, accessibilityLabel, inset = false, dividerInset = 0, destructive = false }: { title: string; subtitle?: string; leading?: ReactNode; trailing?: ReactNode; onPress?: () => void; chevron?: boolean; divider?: boolean; accessibilityLabel?: string; inset?: boolean; dividerInset?: number; destructive?: boolean }) {
  const tokens = useTokens();
  return <Pressable accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={accessibilityLabel} disabled={!onPress} onPress={onPress}
    style={({ pressed }) => ({ minHeight: 56, paddingVertical: 10, paddingHorizontal: inset ? 16 : 0, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? tokens.muted : 'transparent' })}>
    {leading ? <View style={{ flexShrink: 0 }}>{leading}</View> : null}
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}><Text style={[type.body, { color: destructive ? tokens.destructive : tokens.foreground, fontWeight: '500' }]}>{title}</Text>{subtitle ? <Text style={[type.small, { color: tokens.mutedForeground }]}>{subtitle}</Text> : null}</View>
    {trailing ? <View style={{ flexShrink: 0 }}>{trailing}</View> : null}
    {chevron ? <Icon name="ChevronRight" size={20} color={tokens.mutedForeground} /> : null}
    {divider ? <View pointerEvents="none" style={{ position: 'absolute', bottom: 0, right: 0, left: dividerInset, height: StyleSheet.hairlineWidth, backgroundColor: tokens.border }} /> : null}
  </Pressable>;
}

/**
 * Edge-to-edge block of rows (settings-style) with an optional caption label above it.
 * Put it directly inside `Screen` (it cancels the 16 pt screen padding) and give its rows `inset`.
 */
export function ListGroup({ label, children }: { label?: string; children: ReactNode }) {
  const tokens = useTokens();
  return <View style={{ marginHorizontal: -16, gap: 6 }}>
    {label ? <Text accessibilityRole="header" style={[type.caption, { color: tokens.mutedForeground, paddingHorizontal: 16 }]}>{label}</Text> : null}
    <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: tokens.border, backgroundColor: tokens.card }}>{children}</View>
  </View>;
}

/** 40 pt round icon on a 10% tint: the leading element of settings rows and shortcut tiles. */
export function IconTile({ icon, tone = 'primary', size = 40 }: { icon: IconName; tone?: 'primary' | 'muted' | 'destructive' | 'success'; size?: number }) {
  const tokens = useTokens();
  const color = { primary: tokens.primary, muted: tokens.mutedForeground, destructive: tokens.destructive, success: tokens.success }[tone];
  return <View style={{ width: size, height: size, borderRadius: radius.full, backgroundColor: withAlpha(color, tone === 'muted' ? 0.12 : 0.1), alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={Math.round(size / 2)} color={color} /></View>;
}
/** Alias used by TASK-026 wording. */
export const ListRow = ListItem;

/** One shared shimmer clock, so every skeleton on screen sweeps in sync (1.4 s per pass, looping). */
const skeletonSweep = new Animated.Value(0);
let skeletonLoop: Animated.CompositeAnimation | null = null;
let skeletonUsers = 0;
function useSkeletonSweep(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return undefined;
    skeletonUsers += 1;
    if (!skeletonLoop) {
      skeletonSweep.setValue(0);
      skeletonLoop = Animated.loop(Animated.timing(skeletonSweep, { toValue: 1, duration: 1400, easing: standardEasing, useNativeDriver: Platform.OS !== 'web' }));
      skeletonLoop.start();
    }
    return () => {
      skeletonUsers -= 1;
      if (skeletonUsers === 0 && skeletonLoop) { skeletonLoop.stop(); skeletonLoop = null; skeletonSweep.setValue(0); }
    };
  }, [enabled]);
}

/**
 * Loading placeholder on `muted` with a soft highlight that sweeps across (static with reduce motion).
 * Fixed: `width` + `height`. Proportional: `aspectRatio` (e.g. `1` for a product image square)
 * sizes it from `width` and ignores `height` — this is the way to get a real square on web (do not pass
 * `height: undefined` through `style`; RN web keeps the old height). `radius` defaults to `sm`; use `lg` for images.
 */
export function Skeleton({ width = '100%', height = 18, aspectRatio, rounded = 'sm', style }: { width?: number | `${number}%`; height?: number; aspectRatio?: number; rounded?: keyof typeof radius; style?: StyleProp<ViewStyle> }) {
  const tokens = useTokens();
  const reducedMotion = useReducedMotion();
  useSkeletonSweep(!reducedMotion);
  const [boxWidth, setBoxWidth] = useState(0);
  const box: ViewStyle = aspectRatio ? { width, aspectRatio } : { width, height };
  const band = Math.max(80, boxWidth * 0.6);
  const translateX = skeletonSweep.interpolate({ inputRange: [0, 1], outputRange: [-band, boxWidth] });
  return <View accessibilityLabel="Loading" onLayout={(event) => setBoxWidth(event.nativeEvent.layout.width)} style={[box, { backgroundColor: tokens.muted, borderRadius: radius[rounded], overflow: 'hidden' }, style]}>
    {reducedMotion || !boxWidth ? null : <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, width: band, transform: [{ translateX }] }}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs><LinearGradient id="skeleton-sweep" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={tokens.card} stopOpacity={0} /><Stop offset="0.5" stopColor={tokens.card} stopOpacity={0.55} /><Stop offset="1" stopColor={tokens.card} stopOpacity={0} />
        </LinearGradient></Defs>
        <Rect width="100%" height="100%" fill="url(#skeleton-sweep)" />
      </Svg>
    </Animated.View>}
  </View>;
}

/** Icons that already say which scene fits, so existing `<EmptyState icon=…>` callers get art without changes. */
const illustrationForIcon: Partial<Record<IconName, IllustrationName>> = {
  ShoppingCart: 'empty-cart', Package: 'empty-orders', PackageSearch: 'empty-search', SearchX: 'error-not-found',
  Bell: 'empty-notifications', BellOff: 'empty-notifications', ReceiptText: 'empty-statement', Heart: 'empty-wishlist',
  MapPin: 'empty-addresses', WifiOff: 'offline',
};

/**
 * Centered empty/zero state: an illustration (or a tinted icon), one line of title, one of help, and at most one
 * action. `illustration` picks the scene; without it a known `icon` picks one; `illustration={null}` keeps the icon.
 */
export function EmptyState({ title, description, action, icon, illustration }: { title: string; description?: string; action?: ReactNode; icon?: IconName; illustration?: IllustrationName | null }) {
  const tokens = useTokens();
  const art = illustration === undefined && icon ? illustrationForIcon[icon] : illustration;
  return <View style={{ flex: 1, minHeight: 240, justifyContent: 'center', alignItems: 'center', gap: 8, paddingHorizontal: 24, paddingVertical: 32 }}>
    {art ? <Illustration name={art} style={{ marginBottom: 12 }} />
      : icon ? <View style={{ width: 72, height: 72, borderRadius: radius.full, backgroundColor: withAlpha(tokens.primary, 0.1), alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}><Icon name={icon} size={32} strokeWidth={1.75} color={tokens.primary} /></View> : null}
    <Text accessibilityRole="header" style={[type.h3, { color: tokens.foreground, textAlign: 'center' }]}>{title}</Text>
    {description ? <Text style={[type.body, { color: tokens.mutedForeground, textAlign: 'center', maxWidth: 300 }]}>{description}</Text> : null}
    {action ? <View style={{ marginTop: 16, minWidth: 200 }}>{action}</View> : null}
  </View>;
}

/**
 * Failed load with a retry. Inline by default; pass `illustration` ("error-generic" or "offline") when the error is
 * the whole screen.
 */
export function ErrorState({ message = 'Unable to load data', retry, illustration }: { message?: string; retry: () => void; illustration?: IllustrationName }) {
  const tokens = useTokens();
  return <View style={{ gap: 12, paddingVertical: 16 }}>
    {illustration ? <Illustration name={illustration} /> : null}
    <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}><Icon name="CircleExclamationPoint" size={20} color={tokens.destructive} /><Text accessibilityRole="alert" style={[type.body, { color: tokens.foreground, flex: 1 }]}>{message}</Text></View>
    <Button title="Try again" variant="secondary" icon="RotateCw" onPress={retry} />
  </View>;
}

// ---------------------------------------------------------------------------------------------------------------
// Overlays

/**
 * Elevation 2, radius lg on top, surfaceRaised. The panel springs up from the bottom while the scrim fades in
 * (320 ms); closing slides it down in 200 ms. With reduce motion both are a 120 ms cross-fade.
 */
export function BottomSheet({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const tokens = useTokens();
  const { colorScheme } = useThemePreference();
  const reducedMotion = useReducedMotion();
  const [mounted, setMounted] = useState(visible);
  const [height, setHeight] = useState(0);
  const [progress] = useState(() => new Animated.Value(0));
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    const native = Platform.OS !== 'web';
    if (visible) {
      if (reducedMotion) Animated.timing(progress, { toValue: 1, duration: motion.fast, useNativeDriver: native }).start();
      else Animated.spring(progress, { toValue: 1, damping: spring.damping, stiffness: spring.stiffness, mass: spring.mass, useNativeDriver: native }).start();
      return undefined;
    }
    Animated.timing(progress, { toValue: 0, duration: reducedMotion ? motion.fast : motion.base, easing: exitEasing, useNativeDriver: native }).start(({ finished }) => { if (finished) setMounted(false); });
    return undefined;
  }, [visible, reducedMotion, progress]);
  const translateY = reducedMotion ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [height || 400, 0] });
  const opacity = progress.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' });
  return <Modal transparent animationType="none" visible={mounted} onRequestClose={onClose}>
    <Animated.View style={{ flex: 1, opacity: reducedMotion ? opacity : 1 }}>
      <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: tokens.scrim, opacity }} />
      <Pressable accessibilityLabel="Close sheet" onPress={onClose} style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Animated.View style={{ transform: [{ translateY }], width: '100%', maxWidth: 480, alignSelf: 'center' }} onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>
          <Pressable onPress={(event) => event.stopPropagation()} style={[{ padding: 20, paddingTop: 8, paddingBottom: 32, gap: 16, backgroundColor: tokens.surfaceRaised, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: colorScheme === 'dark' ? StyleSheet.hairlineWidth : 0, borderColor: tokens.border }, elevation(2, colorScheme)]}>
            <View style={{ width: 36, height: 4, borderRadius: radius.full, backgroundColor: tokens.border, alignSelf: 'center', marginBottom: 4 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text accessibilityRole="header" style={[type.h3, { color: tokens.foreground, flex: 1 }]}>{title}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} style={({ pressed }) => ({ width: touchTarget, height: touchTarget, marginRight: -12, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? tokens.muted : 'transparent' })}><Icon name="X" size={22} color={tokens.mutedForeground} /></Pressable>
            </View>
            {children}
          </Pressable>
        </Animated.View>
      </Pressable>
    </Animated.View>
  </Modal>;
}

/**
 * Inverted snackbar at the bottom. Slides up 8 pt + fades in (200 ms; fade only, 120 ms, with reduce motion), fades out in 120 ms.
 * `icon` (e.g. `CircleCheck`) leads the message. The caller owns `visible` and the auto-dismiss timer.
 */
export function Toast({ visible, message, actionLabel, onAction, onDismiss, icon }: { visible: boolean; message: string; actionLabel?: string; onAction?: () => void; onDismiss?: () => void; icon?: IconName }) {
  const tokens = useTokens();
  const { colorScheme } = useThemePreference();
  const reducedMotion = useReducedMotion();
  const [progress] = useState(() => new Animated.Value(0));
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  useEffect(() => {
    const native = Platform.OS !== 'web';
    if (visible) {
      Animated.timing(progress, { toValue: 1, duration: reducedMotion ? motion.fast : motion.base, easing: standardEasing, useNativeDriver: native }).start();
      return undefined;
    }
    Animated.timing(progress, { toValue: 0, duration: motion.fast, easing: exitEasing, useNativeDriver: native }).start(({ finished }) => { if (finished) setMounted(false); });
    return undefined;
  }, [visible, reducedMotion, progress]);
  if (!mounted) return null;
  const translateY = reducedMotion ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [8, 0] });
  return <Animated.View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[{ position: 'absolute', left: 16, right: 16, bottom: 20, minHeight: 52, borderRadius: radius.md, paddingLeft: 16, paddingRight: actionLabel ? 4 : 16, paddingVertical: 4, backgroundColor: tokens.foreground, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, opacity: progress, transform: [{ translateY }] }, elevation(1, colorScheme)]}>
    {icon ? <Icon name={icon} size={20} color={tokens.background} /> : null}
    <Text style={[type.small, { color: tokens.background, flex: 1 }]}>{message}</Text>
    {actionLabel ? <Pressable accessibilityRole="button" onPress={onAction ?? onDismiss} style={({ pressed }) => ({ minHeight: touchTarget, justifyContent: 'center', paddingHorizontal: 12, borderRadius: radius.md, opacity: pressed ? 0.7 : 1 })}><Text style={{ color: tokens.background, fontFamily: fontFamily.title, fontSize: 14 }}>{actionLabel}</Text></Pressable> : null}
  </Animated.View>;
}

export function OfflineBanner({ visible = true }: { visible?: boolean }) {
  const tokens = useTokens();
  if (!visible) return null;
  return <View accessibilityRole="alert" style={{ paddingVertical: 8, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, backgroundColor: withAlpha(tokens.warning, 0.14), borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: tokens.border }}>
    <Icon name="WifiOff" size={16} color={tokens.warning} />
    <Text style={[type.small, { color: tokens.foreground }]}>You’re offline. Some actions are unavailable.</Text>
  </View>;
}

// ---------------------------------------------------------------------------------------------------------------
// Inputs

export function QuantityStepper({ value, onChange, min = 1, max = 99 }: { value: number; onChange: (value: number) => void; min?: number; max?: number }) {
  const tokens = useTokens();
  const step = (label: string, icon: IconName, disabled: boolean, next: number) => <PressableScale scaleTo={0.98} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={() => onChange(next)}
    style={({ pressed }) => ({ width: 44, height: 44, borderRadius: radius.md, borderWidth: 1, borderColor: pressed ? tokens.controlBorderHover : tokens.controlBorder, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? tokens.muted : tokens.field, boxShadow: pressed ? undefined : tokens.shadowXs, opacity: disabled ? 0.5 : 1 })}><Icon name={icon} size={18} color={tokens.foreground} /></PressableScale>;
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
    {step('Decrease quantity', 'Minus', value <= min, Math.max(min, value - 1))}
    <Text accessibilityLabel={`Quantity ${value}`} style={{ color: tokens.foreground, minWidth: 32, textAlign: 'center', fontFamily: fontFamily.money, fontSize: 16, fontVariant: ['tabular-nums'] }}>{value}</Text>
    {step('Increase quantity', 'Plus', value >= max, Math.min(max, value + 1))}
  </View>;
}

/**
 * Picker / action menu in a bottom sheet (follows the app theme): the options sit in a `MenuPanel` (radius md,
 * 48 pt rows, trailing check on the selected one). `destructive` options go last, after a divider. Picking closes it.
 */
export function PickerSheet({ visible, title, onClose, options, value, onSelect }: { visible: boolean; title: string; onClose: () => void; options: { value: string; label: string; icon?: IconName; destructive?: boolean }[]; value?: string; onSelect: (value: string) => void }) {
  const regular = options.filter((option) => !option.destructive);
  const destructive = options.filter((option) => option.destructive);
  const pick = (next: string) => { onSelect(next); onClose(); };
  return <BottomSheet visible={visible} title={title} onClose={onClose}>
    <MenuPanel>
      {regular.map((option) => <MenuItem key={option.value} label={option.label} icon={option.icon} selected={option.value === value} onPress={() => pick(option.value)} />)}
      {destructive.length ? <MenuDivider /> : null}
      {destructive.map((option) => <MenuItem key={option.value} label={option.label} icon={option.icon} destructive onPress={() => pick(option.value)} />)}
    </MenuPanel>
  </BottomSheet>;
}
