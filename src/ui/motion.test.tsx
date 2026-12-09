import { act, render, renderHook } from '@testing-library/react-native';
import { StyleSheet, Text } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { BottomBar, Bump, Entering, Money, Toast } from './index';
import { useCountUp } from './motion';
import { motion } from '@/theme/tokens';

let mockReduced = false;
jest.mock('@/lib/motion', () => ({ useReducedMotion: () => mockReduced }));

afterEach(() => { mockReduced = false; jest.useRealTimers(); });

describe('motion tokens', () => {
  it('keeps every token under the 320 ms ceiling except hero', () => {
    expect([motion.fast, motion.base, motion.slow]).toEqual([120, 200, 320]);
    expect(motion.hero).toBeGreaterThanOrEqual(600);
    expect(motion.hero).toBeLessThanOrEqual(900);
    expect(motion.stagger).toBe(30);
    expect(motion.staggerMax).toBe(8);
  });
});

describe('useCountUp', () => {
  it('shows the first value at once, then counts to a new one and ends exactly on it', async () => {
    jest.useFakeTimers();
    const hook = await renderHook(({ value }: { value: string }) => useCountUp(value), { initialProps: { value: '1000' } });
    expect(hook.result.current).toBe('1000');
    await hook.rerender({ value: '3000' });
    expect(hook.result.current).toBe('1000'); // starts from the old number, never flashes the new one
    await act(async () => { await jest.advanceTimersByTimeAsync(motion.slow + 100); });
    expect(hook.result.current).toBe('3000');
  });

  it('keeps decimals exact (no float drift) at the end', async () => {
    jest.useFakeTimers();
    const hook = await renderHook(({ value }: { value: string }) => useCountUp(value), { initialProps: { value: '0.10' } });
    await hook.rerender({ value: '0.30' });
    await act(async () => { await jest.advanceTimersByTimeAsync(motion.slow + 100); });
    expect(hook.result.current).toBe('0.30');
  });

  it('shows the final value at once with reduce motion', async () => {
    mockReduced = true;
    const hook = await renderHook(({ value }: { value: string }) => useCountUp(value, { animateFirst: true }), { initialProps: { value: '1000' } });
    expect(hook.result.current).toBe('1000');
    await hook.rerender({ value: '5000' });
    expect(hook.result.current).toBe('5000');
  });
});

describe('motion components', () => {
  it('Money countUp keeps the spoken label on the final amount', async () => {
    const view = await render(<Money amount="250000" countUp />);
    expect(view.getByLabelText('250,000 dong')).toBeTruthy();
  });

  it('Entering and Bump render their children (and Entering with enabled={false} adds no fade)', async () => {
    const view = await render(<><Entering index={3}><Text>row</Text></Entering><Bump trigger={1}><Text>badge</Text></Bump><Entering enabled={false}><Text>cached</Text></Entering></>);
    expect(view.getByText('row')).toBeTruthy();
    expect(view.getByText('badge')).toBeTruthy();
    expect(view.getByText('cached')).toBeTruthy();
  });

  it('Toast leaves the tree after its exit animation', async () => {
    jest.useFakeTimers();
    const view = await render(<Toast visible message="Added to cart" />);
    expect(view.getByText('Added to cart')).toBeTruthy();
    await view.rerender(<Toast visible={false} message="Added to cart" />);
    await act(async () => { await jest.advanceTimersByTimeAsync(motion.fast + 100); });
    expect(view.queryByText('Added to cart')).toBeNull();
  });
});

describe('BottomBar safe area', () => {
  const padding = async (safeArea: boolean) => {
    const insets = { top: 0, left: 0, right: 0, bottom: 34 };
    const view = await render(<SafeAreaInsetsContext.Provider value={insets}><BottomBar safeArea={safeArea} amount="1000" action={{ title: 'Go', onPress: jest.fn() }} /></SafeAreaInsetsContext.Provider>);
    const root = view.toJSON() as unknown as { props: { style: never } };
    return StyleSheet.flatten(root.props.style).paddingBottom;
  };
  it('pads for the home indicator by default and not on tab screens (safeArea={false})', async () => {
    expect(await padding(true)).toBe(34);
    expect(await padding(false)).toBe(12);
  });
});
