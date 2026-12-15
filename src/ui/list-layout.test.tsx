import { act, fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NotificationsScreen from '../../app/notifications/index';
import { apiRequest } from '@/lib/api';
import { AppHeader, Button, IconButton, ListItem } from './index';

const long = 'Your order JW-20261210-0042 has been packed and handed to the carrier. Tracking details will follow shortly, please keep the parcel dry and check the contents on delivery.';
const mockItems = [
  { id: 'n1', kind: 'ORDER', title: 'Order shipped', body: long, href: '/orders/o1', createdAt: new Date().toISOString(), readAt: null },
  { id: 'n2', kind: 'WALLET', title: 'Top-up received', body: 'Short body', href: '/wallet', createdAt: new Date(Date.now() - 2 * 3600_000).toISOString(), readAt: new Date().toISOString() },
];

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn(), canGoBack: () => true }) }));
jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api'), apiRequest: jest.fn(() => Promise.resolve({ content: mockItems, page: 0, size: 50, totalElements: 2, totalPages: 1 })) }));

const metrics = { frame: { x: 0, y: 0, width: 320, height: 640 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const flat = (style: unknown) => StyleSheet.flatten((typeof style === 'function' ? (style as (s: { pressed: boolean }) => unknown)({ pressed: false }) : style) as StyleProp<ViewStyle>) as Record<string, unknown>;

describe('Notifications layout', () => {
  it('opens the requests screen from an unread money request notification', async () => {
    const notification = { id: 'request-notification', kind: 'WALLET', title: 'Money requested', body: 'A contact asked you to pay.', href: '/wallet/request', createdAt: new Date().toISOString(), readAt: null };
    jest.mocked(apiRequest).mockResolvedValueOnce({ content: [notification] }).mockResolvedValueOnce(undefined);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { gcTime: Infinity } } });
    const view = await render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><NotificationsScreen /></SafeAreaProvider></QueryClientProvider>);
    await fireEvent.press(await view.findByLabelText('Unread. Money requested. A contact asked you to pay.'));
    expect(mockPush).toHaveBeenCalledWith('/wallet/request');
    expect(apiRequest).toHaveBeenCalledWith('/me/notifications/read', expect.objectContaining({ method: 'POST' }));
    client.clear();
  });

  it('insets the rows 16 pt, keeps the time on one line and wraps long body text in the middle column', async () => {
    const view = await render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } })}><SafeAreaProvider initialMetrics={metrics}><NotificationsScreen /></SafeAreaProvider></QueryClientProvider>);
    await act(async () => undefined);
    const row = view.getByLabelText(`Unread. Order shipped. ${long}`);
    expect(flat(row.props.style).paddingHorizontal).toBe(16);
    const body = view.getByText(long);
    expect(body.props.numberOfLines).toBeUndefined(); // wraps, not truncated
    expect(flat(body.parent?.props.style).minWidth).toBe(0);
    const time = view.getByText('now');
    expect(time.props.numberOfLines).toBe(1);
    expect(flat(time.parent?.parent?.props.style).flexShrink).toBe(0); // trailing wrapper never shrinks
    expect(view.getByLabelText('Unread')).toBeTruthy();
  });
});

describe('ListItem', () => {
  it('keeps leading and trailing at their size and lets the text column shrink', async () => {
    const view = await render(<ListItem inset title="Title" subtitle={long} leading={<Text>L</Text>} trailing={<Text>T</Text>} />);
    expect(flat(view.getByText('L').parent?.props.style).flexShrink).toBe(0);
    expect(flat(view.getByText('T').parent?.props.style).flexShrink).toBe(0);
    expect(flat(view.getByText('Title').parent?.props.style)).toMatchObject({ flex: 1, minWidth: 0 });
  });
});

describe('AppHeader right slot', () => {
  // Climb from the rendered child to the slot wrapper (the first ancestor that sets marginRight).
  const slotMargin = async (right: React.ReactElement, find: (view: Awaited<ReturnType<typeof render>>) => { parent: unknown }) => {
    const view = await render(<SafeAreaProvider initialMetrics={metrics}><AppHeader title="T" right={right} /></SafeAreaProvider>);
    let node = find(view).parent as { props: { style?: unknown }; parent: unknown } | null;
    while (node && flat(node.props.style).marginRight === undefined) node = node.parent as typeof node;
    return node ? flat(node.props.style).marginRight : undefined;
  };
  it('pulls icon buttons 12 pt toward the edge but keeps a text button on the 16 pt margin', async () => {
    expect(await slotMargin(<IconButton icon="Bell" accessibilityLabel="Bell" onPress={() => undefined} />, (view) => view.getByLabelText('Bell'))).toBe(-12);
    expect(await slotMargin(<Button title="Mark all read" size="sm" variant="secondary" onPress={() => undefined} />, (view) => view.getByText('Mark all read'))).toBe(0);
  });
});
