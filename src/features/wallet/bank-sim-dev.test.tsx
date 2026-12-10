import { act, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { TopUp, Wallet } from './types';
import { TopUpScreen } from './screens';

const wallet: Wallet = { id: 'u1', status: 'ACTIVE', currency: 'VND', ledgerBalance: '8000000', heldAmount: '0', availableBalance: '8000000', kycTier: 1, limits: { maxBalance: '100000000', perTransaction: '5000000', monthlyOutflow: '10000000', monthlyOutflowUsed: '7000000' } };
const pending: TopUp = { id: 't1', reference: 'TOPUP-REF-1', amount: '50000', status: 'PENDING', qrPayload: 'BANKSIM:TOPUP-REF-1:50000', expiresAt: '2999-01-01T00:00:00Z' };

let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }), useLocalSearchParams: () => mockParams }));
jest.mock('expo-camera', () => ({ CameraView: () => null, useCameraPermissions: () => [{ granted: true }, jest.fn()] }));
jest.mock('@/lib/secure-storage', () => ({ getItemAsync: jest.fn(() => Promise.resolve('false')), setItemAsync: jest.fn(() => Promise.resolve()), deleteItemAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@/lib/session', () => ({ ...jest.requireActual('@/lib/session'), useAuth: () => ({ authenticated: true, initialized: true }) }));
jest.mock('./api', () => {
  const idle = { data: undefined, isLoading: false, isError: false, isRefetching: false, refetch: jest.fn(), isPending: false, mutateAsync: jest.fn() };
  return {
    useWallet: () => ({ ...idle, data: wallet }),
    useContacts: () => ({ ...idle, data: [] }),
    useTopUp: (id: string) => ({ ...idle, data: id ? pending : undefined }),
    useCreateTopUp: () => idle,
    useBankSimTransfer: () => idle,
    useSendTransfer: () => idle,
    useConfirmTransfer: () => idle,
    useInvalidateWalletAfterTransfer: () => jest.fn(),
  };
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = async () => { const view = await render(<QueryClientProvider client={new QueryClient()}><SafeAreaProvider initialMetrics={metrics}><TopUpScreen /></SafeAreaProvider></QueryClientProvider>); await act(async () => undefined); return view; };
const setDev = (value: boolean) => { (globalThis as unknown as { __DEV__: boolean }).__DEV__ = value; };

describe('bank simulator buttons (dev only)', () => {
  const original = (globalThis as unknown as { __DEV__: boolean }).__DEV__;
  afterEach(() => { setDev(original); mockParams = {}; });

  it('shows "Simulate bank transfer" on a pending top-up in a dev build', async () => {
    setDev(true);
    mockParams = { id: 't1' };
    expect((await renderScreen()).getByText('Simulate bank transfer (dev)')).toBeTruthy();
  });

  it('shows "Simulate bank transfer" on the Bank QR screen in a dev build', async () => {
    setDev(true);
    mockParams = { reference: 'REF1', amount: '1000' };
    expect((await renderScreen()).getByText('Simulate bank transfer (dev)')).toBeTruthy();
  });

  it('hides the button in a non-dev build but keeps the QR, reference and auto-update text on a pending top-up', async () => {
    setDev(false);
    mockParams = { id: 't1' };
    const view = await renderScreen();
    expect(view.queryByText('Simulate bank transfer (dev)')).toBeNull();
    expect(view.getByText('TOPUP-REF-1')).toBeTruthy();
    expect(view.getByText(/Expires in/)).toBeTruthy();
    expect(view.getByText(/updates by itself when the bank confirms/)).toBeTruthy();
  });

  it('does not open the Bank QR screen from a reference link in a non-dev build', async () => {
    setDev(false);
    mockParams = { reference: 'REF1', amount: '1000' };
    const view = await renderScreen();
    expect(view.queryByText('Bank QR')).toBeNull();
    expect(view.queryByText('Simulate bank transfer (dev)')).toBeNull();
  });
});
