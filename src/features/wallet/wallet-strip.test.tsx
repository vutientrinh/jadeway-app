import { act, fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { Wallet } from './types';
import { ScanScreen, SendScreen, TopUpScreen } from './screens';
import { WalletStrip } from './wallet-strip';

const wallet: Wallet = { id: 'u1', status: 'ACTIVE', currency: 'VND', ledgerBalance: '8000000', heldAmount: '0', availableBalance: '8000000', kycTier: 1, limits: { maxBalance: '100000000', perTransaction: '5000000', monthlyOutflow: '10000000', monthlyOutflowUsed: '7000000' } };

let mockWallet: { data?: Wallet; isLoading: boolean; isError: boolean };
let mockHidden = 'false';
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn(), navigate: jest.fn() }), useLocalSearchParams: () => mockParams }));
jest.mock('expo-camera', () => ({ CameraView: () => null, useCameraPermissions: () => [{ granted: true }, jest.fn()] }));
jest.mock('@/lib/secure-storage', () => ({ getItemAsync: jest.fn(() => Promise.resolve(mockHidden)), setItemAsync: jest.fn(() => Promise.resolve()), deleteItemAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@/lib/session', () => ({ ...jest.requireActual('@/lib/session'), useAuth: () => ({ authenticated: true, initialized: true }) }));
jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api'), apiRequest: jest.fn(() => Promise.resolve({ userId: 'u2', maskedName: 'An N***', maskedPhone: '090***000' })) }));
jest.mock('./api', () => {
  const idle = { data: undefined, isLoading: false, isError: false, isRefetching: false, refetch: jest.fn(), isPending: false, mutateAsync: jest.fn() };
  return {
    useWallet: () => mockWallet,
    useContacts: () => ({ ...idle, data: [] }),
    useTopUp: () => idle,
    useTransaction: () => idle,
    useCreateTopUp: () => idle,
    useBankSimTransfer: () => idle,
    useSendTransfer: () => idle,
    useConfirmTransfer: () => idle,
    useInvalidateWalletAfterTransfer: () => jest.fn(),
  };
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderWithInsets = async (ui: React.ReactElement) => { const view = await render(<QueryClientProvider client={new QueryClient()}><SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider></QueryClientProvider>); await act(async () => undefined); return view; };

beforeEach(() => { mockWallet = { data: wallet, isLoading: false, isError: false }; mockHidden = 'false'; mockParams = {}; });

describe('WalletStrip', () => {
  it('shows the available balance and the limit left', async () => {
    const view = await renderWithInsets(<WalletStrip />);
    expect(view.getByText('Available')).toBeTruthy();
    expect(view.getByText('Limit left')).toBeTruthy();
    expect(view.getByText(/8\.000\.000/)).toBeTruthy();
    expect(view.getByText(/3\.000\.000/)).toBeTruthy();
  });

  it('hides both values when the balance is hidden', async () => {
    mockHidden = 'true';
    const view = await renderWithInsets(<WalletStrip />);
    expect(view.getByLabelText('Available hidden')).toBeTruthy();
    expect(view.getByLabelText('Limit left hidden')).toBeTruthy();
    expect(view.queryByText(/8\.000\.000/)).toBeNull();
  });

  it('shows skeletons while loading and nothing on error', async () => {
    mockWallet = { isLoading: true, isError: false };
    const loading = await renderWithInsets(<WalletStrip />);
    expect(loading.getByTestId('wallet-strip-loading')).toBeTruthy();
    mockWallet = { isLoading: false, isError: true };
    const failed = await renderWithInsets(<WalletStrip />);
    expect(failed.queryByText('Available')).toBeNull();
  });
});

describe('WalletStrip placement', () => {
  it('shows only the available balance on the Top up form and omits the strip on the Bank QR step', async () => {
    const form = await renderWithInsets(<TopUpScreen />);
    expect(form.getByText('Available')).toBeTruthy();
    expect(form.queryByText('Limit left')).toBeNull();
    mockParams = { reference: 'REF1', amount: '1000' };
    expect((await renderWithInsets(<TopUpScreen />)).queryByText('Available')).toBeNull();
  });

  it('is on the Send recipient step only, not on the amount step', async () => {
    const view = await renderWithInsets(<SendScreen />);
    expect(view.getAllByText('Limit left')).toHaveLength(1);
    await fireEvent.changeText(view.getByPlaceholderText('09…'), '0900000000');
    await fireEvent.press(view.getByText('Find recipient'));
    expect(await view.findByText('Review')).toBeTruthy();
    // The amount step keeps its own inline "Available · Limit left" line and no card strip.
    expect(view.queryByText('Limit left')).toBeNull();
    expect(view.getByText(/Limit left/)).toBeTruthy();
  });

  it('is not on Scan QR', async () => {
    const view = await renderWithInsets(<ScanScreen />);
    expect(view.queryByText('Limit left')).toBeNull();
  });
});
