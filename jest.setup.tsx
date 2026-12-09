/**
 * Global Jest setup (owner: mobile-dev).
 *
 * Lucide icons: every `lucide-react-native` icon renders as `<View testID="icon-<Name>" />`, so feature tests no
 * longer need a local `jest.mock('@/ui/icon', …)` stub. Query icons with `getByTestId('icon-ShoppingCart')`.
 * A test that needs the real SVG icons can call `jest.unmock('lucide-react-native/icons')`.
 */
function mockLucideModule() {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  const cache = new Map<string, unknown>();
  const iconFor = (name: string) => {
    if (!cache.has(name)) {
      const MockIcon = (props: { testID?: string }) => React.createElement(View, { testID: props.testID ?? `icon-${name}` });
      MockIcon.displayName = `MockIcon(${name})`;
      cache.set(name, MockIcon);
    }
    return cache.get(name);
  };
  // `__esModule` makes Babel's `import * as icons` hand back this proxy as-is, so any icon name resolves.
  return new Proxy({}, { get: (_target, key) => (key === '__esModule' ? true : typeof key === 'string' ? iconFor(key) : undefined) });
}

jest.mock('lucide-react-native/icons', () => mockLucideModule());
jest.mock('lucide-react-native', () => mockLucideModule());

// `@/ui/reanimated` (the controls' only Reanimated import) is replaced because Reanimated needs its native runtime, which Jest does not have. This stand-in keeps the API the app uses:
// shared values are `{ value }` boxes, `withTiming` returns its target at once, `useAnimatedStyle` runs the updater
// once, and `Animated.View/Text` are the plain RN components. `useReducedMotion` is false.
jest.mock('@/ui/reanimated', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const RN = jest.requireActual<typeof import('react-native')>('react-native');
  const Reanimated = { View: RN.View, Text: RN.Text, ScrollView: RN.ScrollView, createAnimatedComponent: (component: unknown) => component };
  return {
    __esModule: true,
    Reanimated,
    Easing: { bezier: () => (value: number) => value },
    useSharedValue: (initial: unknown) => React.useRef({ value: initial, get() { return this.value; }, set(next: unknown) { this.value = next; } }).current,
    useAnimatedStyle: (updater: () => object) => updater(),
    useReducedMotion: () => false,
    withTiming: (target: unknown) => target,
    interpolateColor: (_value: number, _input: number[], output: string[]) => output[0],
  };
});
