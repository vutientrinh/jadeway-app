/**
 * Controls v3 (DESIGN.md §4.1, parity with web `frontend/src/components/ui`): Button, IconButton, TextField / Textarea /
 * SelectField (one field chrome), SegmentedControl (sliding pill), Checkbox, Radio, Switch, menu items and PickerSheet.
 * Colours come from `useTokens()` only. Focus and error are a border colour change plus a soft 4 px glow, never a
 * second border or a solid band (v3.2 rule).
 */
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ActivityIndicator, Animated, Easing, Platform, Pressable, ScrollView, Text, TextInput, View, type PressableProps, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import { Reanimated, Easing as ReanimatedEasing, interpolateColor, useAnimatedStyle, useReducedMotion as useReanimatedReducedMotion, useSharedValue, withTiming } from './reanimated';
import * as Haptics from 'expo-haptics';
import { useTokens } from '@/theme/theme';
import { fontFamily, glow, mixColor, motion, radius, touchTarget, type, withAlpha, type ThemeTokens } from '@/theme/tokens';
import { useReducedMotion } from '@/lib/motion';
import { Icon, type IconName } from './icon';

/** Standard easing of the sliding indicator (web `cubic-bezier(.2,0,0,1)`). */
const standardEasing = ReanimatedEasing.bezier(0.2, 0, 0, 1);

// ---------------------------------------------------------------------------------------------------------------
// Press feedback

/**
 * Pressable that eases down to `scaleTo` while held (90 ms in, 120 ms out) — the press feedback for buttons,
 * tiles and cards. No scale when reduce motion is on. `haptic` adds a selection tick on press (native only).
 * `containerStyle` styles the animated wrapper (use it for `flex: 1` in rows); `style` styles the pressable.
 */
export function PressableScale({ containerStyle, scaleTo = 0.97, haptic = false, onPress, onPressIn, onPressOut, disabled, ...props }: PressableProps & { containerStyle?: StyleProp<ViewStyle>; scaleTo?: number; haptic?: boolean }) {
  const reducedMotion = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const animate = (toValue: number) => {
    if (reducedMotion) return;
    Animated.timing(scale, { toValue, duration: toValue === 1 ? motion.exit : 90, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' }).start();
  };
  return <Animated.View style={[containerStyle, { transform: [{ scale }] }]}>
    <Pressable {...props} disabled={disabled}
      onPressIn={(event) => { animate(scaleTo); onPressIn?.(event); }}
      onPressOut={(event) => { animate(1); onPressOut?.(event); }}
      onPress={(event) => { if (haptic && Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => undefined); onPress?.(event); }} />
  </Animated.View>;
}

/** Light impact tick (primary buttons only); never throws if haptics are unavailable. */
function lightHaptic() {
  try { void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)?.catch(() => undefined); } catch { /* no haptics on this device */ }
}

/** Keyboard focus only (web `:focus-visible`); touch and mouse presses never set it. Native has no keyboard focus. */
function useFocusVisible() {
  const [visible, setVisible] = useState(false);
  const handlers = Platform.OS === 'web' ? {
    onFocus: (event: { target?: unknown }) => { const target = event.target as { matches?: (selector: string) => boolean } | undefined; setVisible(Boolean(target?.matches?.(':focus-visible'))); },
    onBlur: () => setVisible(false),
  } : {};
  return [visible, handlers] as const;
}

// ---------------------------------------------------------------------------------------------------------------
// Buttons

export type ButtonVariant = 'primary' | 'secondary' | 'soft' | 'ghost' | 'destructive' | 'link';

const insetHighlight = 'inset 0 1px 0 rgba(255, 255, 255, 0.12)';

/** Rest / pressed / focus-visible look of one variant. Pressed replaces web hover: darker fill, no shadow. */
export function variantStyle(tokens: ThemeTokens, variant: ButtonVariant, pressed: boolean, focused: boolean): { backgroundColor: string; borderColor: string; color: string; boxShadow?: string } {
  const ring = glow(tokens.ring, tokens);
  switch (variant) {
    case 'primary':
      return { backgroundColor: pressed ? tokens.primaryActive : tokens.primary, borderColor: 'transparent', color: tokens.primaryForeground, boxShadow: focused ? `${insetHighlight}, ${ring}` : pressed ? undefined : `${insetHighlight}, ${tokens.shadowXs}` };
    case 'secondary':
      return { backgroundColor: pressed ? tokens.muted : tokens.field, borderColor: focused ? tokens.ring : pressed ? tokens.controlBorderHover : tokens.controlBorder, color: tokens.foreground, boxShadow: focused ? `${tokens.shadowXs}, ${ring}` : pressed ? undefined : tokens.shadowXs };
    case 'soft':
      return { backgroundColor: pressed ? mixColor(tokens.primary, tokens.field, 0.22) : tokens.primarySoft, borderColor: 'transparent', color: tokens.primary, boxShadow: focused ? ring : undefined };
    case 'ghost':
      return { backgroundColor: pressed ? withAlpha(tokens.primary, 0.08) : 'transparent', borderColor: 'transparent', color: tokens.foreground, boxShadow: focused ? ring : undefined };
    case 'destructive':
      return { backgroundColor: pressed ? mixColor(tokens.foreground, tokens.destructive, 0.12) : tokens.destructive, borderColor: 'transparent', color: tokens.destructiveForeground, boxShadow: focused ? glow(tokens.destructive, tokens) : undefined };
    case 'link':
      return { backgroundColor: 'transparent', borderColor: 'transparent', color: tokens.primary, boxShadow: focused ? ring : undefined };
  }
}

/**
 * One button for the whole app (DESIGN.md §4.1). `md` = 48 (mobile minimum), `sm` = 40 + 4 hit slop for inline row
 * actions. Pressed: darker fill + scale 0.98 (primary also ticks a light haptic). Disabled 50%; loading swaps the
 * leading icon for a spinner and keeps the label. Destructive only inside a confirm sheet.
 */
export function Button({ title, onPress, variant = 'primary', loading = false, disabled = false, accessibilityLabel, icon, size = 'md' }: { title: string; onPress?: () => void; variant?: ButtonVariant; loading?: boolean; disabled?: boolean; accessibilityLabel?: string; icon?: IconName; size?: 'md' | 'sm' }) {
  const tokens = useTokens();
  const [focused, focusHandlers] = useFocusVisible();
  const small = size === 'sm';
  const link = variant === 'link';
  const inactive = disabled || loading;
  const press = () => {
    if (variant === 'primary' && Platform.OS !== 'web') lightHaptic();
    onPress?.();
  };
  return <PressableScale scaleTo={link ? 1 : 0.98} accessibilityRole={link ? 'link' : 'button'} accessibilityLabel={accessibilityLabel ?? title} accessibilityState={{ disabled: inactive, busy: loading }} disabled={inactive} onPress={press} hitSlop={small ? 4 : undefined} {...focusHandlers}
    style={({ pressed }) => {
      const look = variantStyle(tokens, variant, pressed && !inactive, focused);
      return { minHeight: small ? 40 : touchTarget, paddingHorizontal: link ? 0 : small ? 12 : 20, borderRadius: link ? radius.sm : radius.md, borderWidth: 1, borderColor: look.borderColor, backgroundColor: look.backgroundColor, boxShadow: look.boxShadow, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.5 : 1 };
    }}>
    {({ pressed }) => {
      const color = variantStyle(tokens, variant, false, false).color;
      return <>
        {loading ? <ActivityIndicator color={color} size="small" /> : icon ? <Icon name={icon} size={small ? 16 : 20} color={color} /> : null}
        <Text numberOfLines={1} style={{ color, fontFamily: variant === 'primary' && !small ? fontFamily.title : fontFamily.medium, fontSize: small ? 14 : 16, lineHeight: small ? 20 : 22, textDecorationLine: link && pressed ? 'underline' : 'none' }}>{title}</Text>
      </>;
    }}
  </PressableScale>;
}

/**
 * Square 48 pt icon-only button (radius md) for headers and toolbars; `variant` as on `Button` (default `ghost`).
 * Optional `badge` shows a count dot (e.g. unread).
 */
export function IconButton({ icon, onPress, accessibilityLabel, color, badge, style, disabled = false, variant = 'ghost' }: { icon: IconName; onPress?: () => void; accessibilityLabel: string; color?: string; badge?: string; style?: StyleProp<ViewStyle>; disabled?: boolean; variant?: Exclude<ButtonVariant, 'link'> }) {
  const tokens = useTokens();
  const [focused, focusHandlers] = useFocusVisible();
  return <PressableScale scaleTo={0.94} accessibilityRole="button" accessibilityLabel={badge ? `${accessibilityLabel}, ${badge}` : accessibilityLabel} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} containerStyle={style} {...focusHandlers}
    style={({ pressed }) => {
      const look = variantStyle(tokens, variant, pressed && !disabled, focused);
      return { width: touchTarget, height: touchTarget, borderRadius: radius.md, borderWidth: 1, borderColor: look.borderColor, alignItems: 'center', justifyContent: 'center', backgroundColor: look.backgroundColor, boxShadow: look.boxShadow, opacity: disabled ? 0.5 : 1 };
    }}>
    <Icon name={icon} size={24} color={color ?? variantStyle(tokens, variant, false, false).color} />
    {badge ? <View style={{ position: 'absolute', top: 6, right: 4, minWidth: 18, height: 18, paddingHorizontal: 5, borderRadius: radius.full, backgroundColor: tokens.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: tokens.primaryForeground, fontFamily: fontFamily.title, fontSize: 11, lineHeight: 14, fontVariant: ['tabular-nums'] }}>{badge}</Text></View> : null}
  </PressableScale>;
}

// ---------------------------------------------------------------------------------------------------------------
// Fields

/** react-native-web accepts `outlineStyle`; the RN types do not list it. */
const webNoOutline = { outlineStyle: 'none', outlineWidth: 0 } as unknown as TextStyle;

/**
 * The one field chrome (Input, Textarea, Select trigger): `field` fill, `fieldBorder` at rest + resting lift.
 * Focus = `ring` border + soft glow; invalid = `destructive` border + the same glow (stays red while focused);
 * disabled / read-only = `muted` fill, no lift. 1 pt border always, so nothing shifts.
 */
export function FieldFrame({ focused = false, invalid = false, disabled = false, readOnly = false, multiline = false, style, children }: { focused?: boolean; invalid?: boolean; disabled?: boolean; readOnly?: boolean; multiline?: boolean; style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const tokens = useTokens();
  const flat = disabled || readOnly;
  const borderColor = invalid ? tokens.destructive : focused ? tokens.ring : tokens.fieldBorder;
  const lift = flat ? undefined : tokens.shadowXs;
  const halo = invalid ? glow(tokens.destructive, tokens) : focused ? glow(tokens.ring, tokens) : undefined;
  const boxShadow = [lift, halo].filter(Boolean).join(', ') || undefined;
  return <View style={[{ minHeight: multiline ? 112 : touchTarget, flexDirection: 'row', alignItems: multiline ? 'flex-start' : 'center', borderWidth: 1, borderColor, borderRadius: radius.md, backgroundColor: flat ? tokens.muted : tokens.field, boxShadow }, style]}>{children}</View>;
}

/** Label above (14 / 500), then the field, then the error (icon + message) or the hint (small, muted). */
function FieldShell({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  const tokens = useTokens();
  return <View style={{ gap: 6 }}>
    <Text style={[type.small, { color: tokens.foreground, fontFamily: fontFamily.medium }]}>{label}</Text>
    {children}
    {error ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}><Icon name="CircleExclamationPoint" size={16} color={tokens.destructive} /><Text accessibilityRole="alert" style={[type.small, { color: tokens.destructive, flex: 1 }]}>{error}</Text></View>
      : hint ? <Text style={[type.small, { color: tokens.mutedForeground }]}>{hint}</Text> : null}
  </View>;
}

/**
 * Labelled input. `leading` (icon, country code) and `trailing` (clear, unit, show-password toggle, 48 pt) sit inside
 * the field. `multiline` makes it a Textarea. `style` styles the inner `TextInput`.
 */
export function TextField({ label, error, hint, leading, trailing, ...props }: TextInputProps & { label: string; error?: string; hint?: string; leading?: ReactNode; trailing?: ReactNode }) {
  const tokens = useTokens();
  const [focused, setFocused] = useState(false);
  const disabled = props.editable === false;
  const multiline = Boolean(props.multiline);
  return <FieldShell label={label} error={error} hint={hint}>
    <FieldFrame focused={focused} invalid={Boolean(error)} disabled={disabled} readOnly={props.readOnly} multiline={multiline}>
      {leading ? <View style={{ paddingLeft: 12, alignSelf: multiline ? 'flex-start' : 'center', paddingTop: multiline ? 14 : 0 }}>{leading}</View> : null}
      <TextInput placeholderTextColor={tokens.mutedForeground} {...props} accessibilityLabel={props.accessibilityLabel ?? label} accessibilityHint={error ?? hint ?? props.accessibilityHint}
        onFocus={(event) => { setFocused(true); props.onFocus?.(event); }} onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
        style={[{ flex: 1, alignSelf: 'stretch', minHeight: multiline ? 110 : touchTarget - 2, paddingHorizontal: 12, paddingVertical: multiline ? 12 : 0, color: disabled ? tokens.mutedForeground : tokens.foreground, fontSize: 16, borderWidth: 0, textAlignVertical: multiline ? 'top' : 'center' }, Platform.OS === 'web' ? webNoOutline : null, props.style]} />
      {trailing ? <View style={{ width: touchTarget, alignSelf: multiline ? 'flex-start' : 'stretch', height: multiline ? touchTarget : undefined, alignItems: 'center', justifyContent: 'center' }}>{trailing}</View> : null}
    </FieldFrame>
  </FieldShell>;
}

/** Multi-line `TextField` (112 pt minimum). */
export function Textarea(props: Omit<TextInputProps, 'multiline'> & { label: string; error?: string; hint?: string; leading?: ReactNode; trailing?: ReactNode }) {
  return <TextField {...props} multiline />;
}

/**
 * Picker trigger drawn as a field (open a `PickerSheet` from `onPress`). `open` keeps the focus look while the sheet
 * is up. Shows `value`, or `placeholder` in muted text.
 */
export function SelectField({ label, value, placeholder = 'Select', onPress, open = false, error, hint, disabled = false, accessibilityLabel }: { label: string; value?: string; placeholder?: string; onPress: () => void; open?: boolean; error?: string; hint?: string; disabled?: boolean; accessibilityLabel?: string }) {
  const tokens = useTokens();
  const [focused, focusHandlers] = useFocusVisible();
  return <FieldShell label={label} error={error} hint={hint}>
    <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? `${label}, ${value ?? placeholder}`} accessibilityState={{ disabled, expanded: open }} disabled={disabled} onPress={onPress} {...focusHandlers}>
      <FieldFrame focused={open || focused} invalid={Boolean(error)} disabled={disabled}>
        <Text numberOfLines={1} style={{ flex: 1, paddingHorizontal: 12, fontSize: 16, color: disabled || value === undefined ? tokens.mutedForeground : tokens.foreground }}>{value ?? placeholder}</Text>
        <View style={{ width: 40, alignItems: 'center' }}><Icon name="ChevronDown" size={20} color={tokens.mutedForeground} /></View>
      </FieldFrame>
    </Pressable>
  </FieldShell>;
}

// ---------------------------------------------------------------------------------------------------------------
// Segmented control with a sliding indicator

type Segment = { key: string; label: string; count?: number };

/** Label whose colour cross-fades (120 ms) between muted and foreground as the segment is (de)selected. */
function SegmentLabel({ item, active }: { item: Segment; active: boolean }) {
  const tokens = useTokens();
  const reduced = useReanimatedReducedMotion();
  const progress = useSharedValue(active ? 1 : 0);
  useEffect(() => { progress.set(withTiming(active ? 1 : 0, { duration: reduced ? 0 : 120 })); }, [active, reduced, progress]);
  const colors = { from: tokens.mutedForeground, to: tokens.foreground };
  const animatedColor = useAnimatedStyle(() => ({ color: interpolateColor(progress.get(), [0, 1], [colors.from, colors.to]) }), [colors.from, colors.to]);
  return <>
    <Reanimated.Text numberOfLines={1} style={[type.small, { fontFamily: fontFamily.medium }, animatedColor]}>{item.label}</Reanimated.Text>
    {item.count !== undefined ? <View style={{ minWidth: 20, paddingHorizontal: 6, borderRadius: radius.full, backgroundColor: active ? tokens.primarySoft : withAlpha(tokens.foreground, 0.08) }}>
      <Text style={[type.caption, { textAlign: 'center', color: active ? tokens.primary : tokens.mutedForeground, fontVariant: ['tabular-nums'] }]}>{item.count}</Text>
    </View> : null}
  </>;
}

/**
 * Filter tabs / status queues. `muted` track, one `field` pill (with the resting lift) that slides to the selected
 * segment, moving and resizing over 200 ms (`cubic-bezier(.2,0,0,1)`, transform + width only). First placement and
 * layout changes (font load, count change) are instant, and so is every move when reduce motion is on. The track
 * scrolls horizontally; a selected tab that is off screen is scrolled into view.
 */
export function SegmentedControl({ items, selected, onChange, label }: { items: Segment[]; selected: string; onChange: (key: string) => void; label?: string }) {
  const tokens = useTokens();
  const reduced = useReanimatedReducedMotion();
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const view = useRef({ width: 0, offset: 0, tabs: new Map<string, { x: number; width: number }>() });
  const placed = useRef(false);
  const selectedKey = useRef(selected);
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const opacity = useSharedValue(0);

  const reveal = (key: string) => {
    const { width: visible, offset, tabs } = view.current;
    const tab = tabs.get(key);
    if (!tab || !visible || (tab.x >= offset && tab.x + tab.width <= offset + visible)) return;
    scroller.current?.scrollTo({ x: Math.max(0, tab.x - 24), animated: false });
  };
  const place = (key: string, animate: boolean) => {
    const tab = view.current.tabs.get(key);
    if (!tab) return;
    if (!placed.current || !animate || reduced) {
      x.set(tab.x); width.set(tab.width);
      if (!placed.current) { opacity.set(1); placed.current = true; }
    } else {
      const timing = { duration: motion.indicator, easing: standardEasing };
      x.set(withTiming(tab.x, timing)); width.set(withTiming(tab.width, timing));
    }
  };
  useEffect(() => { selectedKey.current = selected; place(selected, true); reveal(selected); }, [selected]); // eslint-disable-line react-hooks/exhaustive-deps

  const indicator = useAnimatedStyle(() => ({ opacity: opacity.get(), width: width.get(), transform: [{ translateX: x.get() }] }));
  return <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 4 }} accessibilityLabel={label} accessibilityRole="tablist" scrollEventThrottle={32}
    onScroll={(event) => { view.current.offset = event.nativeEvent.contentOffset.x; }}
    onLayout={(event) => { view.current.width = event.nativeEvent.layout.width; reveal(selected); }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4, borderRadius: radius.full, backgroundColor: tokens.muted }}>
      <Reanimated.View pointerEvents="none" testID="segmented-indicator" style={[{ position: 'absolute', top: 4, bottom: 4, left: 0, borderRadius: radius.full, backgroundColor: tokens.field, boxShadow: tokens.shadowXs }, indicator]} />
      {items.map((item) => {
        const active = selected === item.key;
        return <Pressable key={item.key} accessibilityRole="tab" accessibilityState={{ selected: active }} hitSlop={{ top: 4, bottom: 4 }} onPress={() => onChange(item.key)}
          onLayout={(event) => { const { x: left, width: size } = event.nativeEvent.layout; view.current.tabs.set(item.key, { x: left, width: size }); if (item.key === selectedKey.current) { place(item.key, false); reveal(item.key); } }}
          style={{ minHeight: 40, paddingHorizontal: 16, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8 }}>
          <SegmentLabel item={item} active={active} />
        </Pressable>;
      })}
    </View>
  </ScrollView>;
}

/** Previous name; same component. */
export const SegmentedTabs = SegmentedControl;

// ---------------------------------------------------------------------------------------------------------------
// Selection controls (touch row ≥ 48, visual 18 / 36×20)

function SelectionRow({ role, checked, onPress, label, disabled, accessibilityLabel, control }: { role: 'checkbox' | 'radio' | 'switch'; checked: boolean | 'mixed'; onPress: () => void; label?: string; disabled: boolean; accessibilityLabel?: string; control: (pressed: boolean) => ReactNode }) {
  const tokens = useTokens();
  const [focused, focusHandlers] = useFocusVisible();
  return <Pressable accessibilityRole={role} accessibilityLabel={accessibilityLabel ?? label} accessibilityState={{ checked, disabled }} disabled={disabled} onPress={onPress} {...focusHandlers}
    style={({ pressed }) => ({ minHeight: touchTarget, flexDirection: 'row', alignItems: 'center', gap: 12, opacity: disabled ? 0.5 : 1, boxShadow: focused ? glow(tokens.ring, tokens) : undefined, borderRadius: radius.sm, backgroundColor: pressed && !disabled ? withAlpha(tokens.primary, 0.05) : 'transparent' })}>
    {({ pressed }) => <>
      {control(pressed)}
      {label ? <Text style={[type.body, { flex: 1, color: tokens.foreground }]}>{label}</Text> : null}
    </>}
  </Pressable>;
}

/** 18 pt box, radius sm, `input` outline, `primary` fill when checked (a minus when `indeterminate`). */
export function Checkbox({ checked, onChange, label, disabled = false, indeterminate = false, accessibilityLabel }: { checked: boolean; onChange: (checked: boolean) => void; label?: string; disabled?: boolean; indeterminate?: boolean; accessibilityLabel?: string }) {
  const tokens = useTokens();
  const on = checked || indeterminate;
  return <SelectionRow role="checkbox" checked={indeterminate ? 'mixed' : checked} onPress={() => onChange(!checked)} label={label} disabled={disabled} accessibilityLabel={accessibilityLabel}
    control={(pressed) => <View style={{ width: 18, height: 18, borderRadius: radius.sm, borderWidth: 1, borderColor: on ? tokens.primary : pressed ? tokens.controlBorderHover : tokens.input, backgroundColor: on ? tokens.primary : tokens.field, alignItems: 'center', justifyContent: 'center' }}>
      {on ? <Icon name={indeterminate ? 'Minus' : 'Check'} size={14} strokeWidth={3} color={tokens.primaryForeground} /> : null}
    </View>} />;
}

/** 18 pt circle; selected = `primary` ring with a filled centre. Group them yourself and pass `selected` / `onSelect`. */
export function Radio({ selected, onSelect, label, disabled = false, accessibilityLabel }: { selected: boolean; onSelect: () => void; label?: string; disabled?: boolean; accessibilityLabel?: string }) {
  const tokens = useTokens();
  return <SelectionRow role="radio" checked={selected} onPress={onSelect} label={label} disabled={disabled} accessibilityLabel={accessibilityLabel}
    control={(pressed) => <View style={{ width: 18, height: 18, borderRadius: radius.full, borderWidth: selected ? 5 : 1, borderColor: selected ? tokens.primary : pressed ? tokens.controlBorderHover : tokens.input, backgroundColor: selected ? tokens.primaryForeground : tokens.field }} />} />;
}

/** 36 × 20 switch; the thumb slides in 120 ms (instant with reduce motion). */
export function Switch({ value, onValueChange, label, disabled = false, accessibilityLabel }: { value: boolean; onValueChange: (value: boolean) => void; label?: string; disabled?: boolean; accessibilityLabel?: string }) {
  const tokens = useTokens();
  const reduced = useReanimatedReducedMotion();
  const position = useSharedValue(value ? 1 : 0);
  useEffect(() => { position.set(withTiming(value ? 1 : 0, { duration: reduced ? 0 : 120 })); }, [value, reduced, position]);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: position.get() * 16 }] }));
  return <SelectionRow role="switch" checked={value} onPress={() => onValueChange(!value)} label={label} disabled={disabled} accessibilityLabel={accessibilityLabel}
    control={() => <View style={{ width: 36, height: 20, borderRadius: radius.full, borderWidth: 1, borderColor: value ? tokens.primary : tokens.input, backgroundColor: value ? tokens.primary : tokens.muted, justifyContent: 'center' }}>
      <Reanimated.View style={[{ width: 16, height: 16, marginLeft: 1, borderRadius: radius.full, backgroundColor: value ? tokens.primaryForeground : tokens.mutedForeground, boxShadow: tokens.shadowXs }, thumb]} />
    </View>} />;
}

// ---------------------------------------------------------------------------------------------------------------
// Menus and pickers

/** Menu panel: `surfaceRaised` (the theme's popover surface), 1 pt `border`, radius md, padding 4. */
export function MenuPanel({ children }: { children: ReactNode }) {
  const tokens = useTokens();
  return <View accessibilityRole="menu" style={{ padding: 4, borderRadius: radius.md, borderWidth: 1, borderColor: tokens.border, backgroundColor: tokens.surfaceRaised }}>{children}</View>;
}

/** Thin divider between menu groups (4 pt margin). */
export function MenuDivider() {
  const tokens = useTokens();
  return <View style={{ height: 1, marginVertical: 4, backgroundColor: tokens.border }} />;
}

/**
 * Menu / picker row: 48 pt, radius sm, 20 pt icon in `mutedForeground`, pressed = `muted` fill. A `selected` single
 * choice shows a trailing check; `checked` makes it a multi-choice checkbox row (box at the start). A destructive
 * item uses `destructive` text and belongs last, after a `MenuDivider`.
 */
export function MenuItem({ label, onPress, icon, selected = false, checked, destructive = false, disabled = false }: { label: string; onPress: () => void; icon?: IconName; selected?: boolean; checked?: boolean; destructive?: boolean; disabled?: boolean }) {
  const tokens = useTokens();
  const multi = checked !== undefined;
  return <Pressable accessibilityRole={multi ? 'checkbox' : 'menuitem'} accessibilityState={{ disabled, selected: multi ? undefined : selected, checked: multi ? checked : undefined }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => ({ minHeight: touchTarget, paddingHorizontal: 12, borderRadius: radius.sm, flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: pressed ? tokens.muted : 'transparent', opacity: disabled ? 0.5 : 1 })}>
    {multi ? <View style={{ width: 18, height: 18, borderRadius: radius.sm, borderWidth: 1, borderColor: checked ? tokens.primary : tokens.input, backgroundColor: checked ? tokens.primary : tokens.field, alignItems: 'center', justifyContent: 'center' }}>{checked ? <Icon name="Check" size={14} strokeWidth={3} color={tokens.primaryForeground} /> : null}</View>
      : icon ? <Icon name={icon} size={20} color={destructive ? tokens.destructive : tokens.mutedForeground} /> : null}
    <Text numberOfLines={1} style={[type.body, { flex: 1, color: destructive ? tokens.destructive : tokens.foreground }]}>{label}</Text>
    {!multi && selected ? <Icon name="Check" size={20} color={tokens.primary} /> : null}
  </Pressable>;
}
