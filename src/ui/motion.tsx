/**
 * Motion kit (TASK-030, DESIGN.md §5). Everything here reads `motion` tokens and `useReducedMotion`:
 * with reduce motion on, movement is dropped and changes become a 120 ms cross-fade; count-ups show the final value.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, type StyleProp, type ViewStyle } from 'react-native';
import { Big } from 'big.js';
import { useReducedMotion } from '@/lib/motion';
import { motion, spring } from '@/theme/tokens';

const native = Platform.OS !== 'web';
/** `cubic-bezier(.2,0,0,1)` and the exit curve `(.3,0,1,1)`. */
export const standardEasing = Easing.bezier(0.2, 0, 0, 1);
export const exitEasing = Easing.bezier(0.3, 0, 1, 1);

/**
 * Plays a list item's first appearance: fade + 8 pt rise, `index × 30 ms` later (only the first 8 items stagger, the
 * rest enter with the 8th). Runs once on mount, so scrolling and refetches never replay it. `enabled={false}` renders
 * the children untouched (use it when the data was already cached or the list is a refetch).
 */
export function Entering({ index = 0, enabled = true, distance = 8, duration, children, style }: { index?: number; enabled?: boolean; /** Rise in pt; `0` = fade only (swapping a value in place). */ distance?: number; /** Override the length (ms); default `base`. */ duration?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [play] = useState(enabled);
  const [progress] = useState(() => new Animated.Value(play ? 0 : 1));
  useEffect(() => {
    if (!play) return undefined;
    const animation = Animated.timing(progress, {
      toValue: 1, duration: reduced ? motion.fast : (duration ?? motion.base), delay: reduced ? 0 : Math.min(index, motion.staggerMax - 1) * motion.stagger,
      easing: standardEasing, useNativeDriver: native,
    });
    animation.start();
    return () => animation.stop();
    // Mount only: a list's first appearance, never on scroll or re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!play) return <Animated.View style={style}>{children}</Animated.View>;
  const translateY = reduced ? 0 : progress.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] });
  return <Animated.View style={[style, { opacity: progress, transform: [{ translateY }] }]}>{children}</Animated.View>;
}

/**
 * One scale "bump" each time `trigger` changes (not on mount): 1 → 1.25 → 1 with a spring. Wrap a badge or icon.
 * Nothing moves with reduce motion.
 */
export function Bump({ trigger, children, style }: { trigger: unknown; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const [scale] = useState(() => new Animated.Value(1));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (reduced) return;
    scale.setValue(1.25);
    Animated.spring(scale, { toValue: 1, damping: spring.damping, stiffness: spring.stiffness, mass: spring.mass, useNativeDriver: native }).start();
  }, [trigger, reduced, scale]);
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

/** Decimal places of a decimal string (`"12.50"` → 2). */
function scaleOf(amount: string): number {
  const dot = amount.indexOf('.');
  return dot < 0 ? 0 : amount.length - dot - 1;
}

/**
 * Counts a decimal-string amount up (or down) to `value` in `motion.slow` and returns the string to render. The first
 * value shown is the final one when `animateFirst` is false (default); a later change animates from the old value.
 * Exact at both ends (Big.js), so the resting value is never a rounded float. Reduce motion: always the final value.
 */
export function useCountUp(value: string, { animateFirst = false, duration = motion.slow }: { animateFirst?: boolean; duration?: number } = {}): string {
  const reduced = useReducedMotion();
  // `frame` is the in-flight text (null = rest, show `value`). A new target re-seeds it during render so the old
  // number never flashes as the new one.
  const [state, setState] = useState<{ target: string; from: string; frame: string | null }>(() => ({ target: value, from: animateFirst && !reduced ? '0' : value, frame: animateFirst && !reduced ? '0' : null }));
  if (state.target !== value) {
    const from = state.frame ?? state.target;
    setState({ target: value, from, frame: reduced ? null : from });
  }
  const { target, from } = state;
  useEffect(() => {
    if (reduced || from === target) return undefined;
    let start: Big; let end: Big;
    try { start = new Big(from); end = new Big(target); } catch { return undefined; }
    const places = scaleOf(target);
    const progress = new Animated.Value(0);
    const id = progress.addListener(({ value: p }) => setState((current) => (current.target === target ? { ...current, frame: p >= 1 ? null : start.plus(end.minus(start).times(p)).round(places).toFixed(places) } : current)));
    Animated.timing(progress, { toValue: 1, duration, easing: standardEasing, useNativeDriver: false }).start(({ finished }) => { if (finished) setState((current) => (current.target === target ? { ...current, from: target, frame: null } : current)); });
    return () => { progress.removeListener(id); progress.stopAnimation(); };
  }, [target, from, reduced, duration]);
  return reduced ? value : state.frame ?? value;
}
