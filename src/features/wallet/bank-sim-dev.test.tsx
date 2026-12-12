import { act, fireEvent, render } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { TopUp, Wallet } from './types';
import { ApiError } from '@/lib/api';
import { formatMoney } from '@/lib/money';
import { SendScreen, TopUpScreen } from './screens';

const wallet: Wallet = { id: 'u1', status: 'ACTIVE', currency: 'VND', ledgerBalance: '8000000', heldAmount: '0', availableBalance: '8000000', kycTier: 1, limits: { maxBalance: '100000000', perTransaction: '5000000', monthlyOutflow: '10000000', monthlyOutflowUsed: '7000000' } };
const pending: TopUp = { id: 't1', reference: 'TOPUP-REF-1', amount: '50000', status: 'PENDING', qrPayload: 'BANKSIM:TOPUP-REF-1:50000', expiresAt: '2999-01-01T00:00:00Z' };

let mockParams: Record<string, string> = {};
let mockWallet = wallet;
const mockCreate = jest.fn();

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }), useLocalSearchParams: () => mockParams }));
jest.mock('expo-camera', () => ({ CameraView: () => null, useCameraPermissions: () => [{ granted: true }, jest.fn()] }));
jest.mock('@/lib/secure-storage', () => ({ getItemAsync: jest.fn(() => Promise.resolve('false')), setItemAsync: jest.fn(() => Promise.resolve()), deleteItemAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@/lib/session', () => ({ ...jest.requireActual('@/lib/session'), useAuth: () => ({ authenticated: true, initialized: true }) }));
jest.mock('./api', () => {
  const idle = { data: undefined, isLoading: false, isError: false, isRefetching: false, refetch: jest.fn(), isPending: false, mutateAsync: jest.fn() };
  return {
    useWallet: () => ({ ...idle, data: mockWallet }),
    useContacts: () => ({ ...idle, data: [] }),
    useTopUp: (id: string) => ({ ...idle, data: id ? pending : undefined }),
    useCreateTopUp: () => ({ ...idle, mutateAsync: mockCreate }),
    useBankSimTransfer: () => idle,
    useSendTransfer: () => idle,
    useConfirmTransfer: () => idle,
    useInvalidateWalletAfterTransfer: () => jest.fn(),
    useTransaction: () => idle,
  };
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = async (Screen = TopUpScreen) => { const view = await render(<QueryClientProvider client={new QueryClient()}><SafeAreaProvider initialMetrics={metrics}><Screen /></SafeAreaProvider></QueryClientProvider>); await act(async () => undefined); return view; };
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

describe('wallet limit guidance', () => {
  afterEach(() => { mockWallet = wallet; mockParams = {}; mockCreate.mockReset(); });

  it.each([
    [undefined, false],
    ['2000000', true],
    ['5000000', false],
    ['5000001', false],
    ['0', true],
  ])('shows OTP guidance and the key icon only when threshold %s allows a code to apply', async (otpThreshold, shown) => {
    mockWallet = { ...wallet, otpThreshold };
    const view = await renderScreen(SendScreen);
    expect(view.getByText('Before you send')).toBeTruthy();
    expect(Boolean(view.queryByTestId('icon-KeyRound'))).toBe(shown);
    if (shown && otpThreshold !== undefined) expect(view.getByText(`Amounts over ${formatMoney(otpThreshold)} need a code.`)).toBeTruthy();
    else expect(view.queryByText(/need a code/)).toBeNull();
  });

  it.each([['8000000', '92.000.000'], ['100000000', '0'], ['100000001', '0']])(
    'shows remaining balance capacity for ledger balance %s, regardless of available balance',
    async (ledgerBalance, displayed) => {
      mockWallet = { ...wallet, ledgerBalance, availableBalance: '7000000' };
      const view = await renderScreen();
      expect(view.getByText(new RegExp(`You can add up to ${displayed.replaceAll('.', '\\.')}`))).toBeTruthy();
    },
  );

  it('shows the server detail when a top-up is rejected with 422', async () => {
    mockParams = { amount: '93000000' };
    const detail = 'This is over your wallet limit. You can add up to 92000000 ₫.';
    mockCreate.mockRejectedValueOnce(new ApiError(422, { detail }));
    const view = await renderScreen();
    await fireEvent.press(view.getByRole('button', { name: 'Create VietQR' }));
    expect(await view.findByText(detail)).toBeTruthy();
  });
});
