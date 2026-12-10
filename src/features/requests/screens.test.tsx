import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useContacts } from '@/features/wallet/api';
import { useCreateRequest, useMoneyRequests, useRequestAction, type MoneyRequest } from './api';
import { sendParamsForRequest, requestAmountError } from './logic';
import { NewRequestScreen, RequestsScreen } from './screens';

jest.mock('./api', () => ({ useCreateRequest: jest.fn(), useMoneyRequests: jest.fn(), useRequestAction: jest.fn() }));
jest.mock('@/features/wallet/api', () => ({ useContacts: jest.fn() }));
jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api'), apiRequest: jest.fn() }));
jest.mock('expo-router', () => ({ useRouter: jest.fn() }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn() }));
// The wallet screens module pulls in the camera and QR stack; only the keypad is needed here.
jest.mock('@/features/wallet/screens', () => {
  const { Pressable, Text } = jest.requireActual('react-native');
  return { AmountKeypad: ({ setAmount, onEdit }: { setAmount: (v: string) => void; onEdit: () => void }) => <Pressable accessibilityLabel="Enter 50000" onPress={() => { setAmount('50000'); onEdit(); }}><Text>keypad</Text></Pressable> };
});

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderScreen = async (ui: ReactElement) => { const view = await render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>); await act(async () => undefined); return view; };
const router = { push: jest.fn(), replace: jest.fn(), back: jest.fn(), canGoBack: () => true };
const incoming: MoneyRequest = { id: 'r1', direction: 'INCOMING', status: 'PENDING', amount: '50000', note: 'Lunch', createdAt: '2026-12-01T10:00:00Z', counterparty: { userId: 'u2', maskedName: 'Lan Tran', maskedPhone: '090***123', phone: '0901234123' } };
const list = (data?: MoneyRequest[], extra: object = {}) => jest.mocked(useMoneyRequests).mockReturnValue({ data, isPending: !data, isError: false, isRefetching: false, refetch: jest.fn(), ...extra } as never);

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useRouter).mockReturnValue(router as never);
});

describe('request money logic', () => {
  it('prefills Send from an accepted request', () => {
    expect(sendParamsForRequest(incoming)).toEqual({ amount: '50000', phone: '0901234123', note: 'Lunch' });
    expect(sendParamsForRequest({ ...incoming, note: '', counterparty: { ...incoming.counterparty, phone: undefined } })).toEqual({ amount: '50000' });
  });
  it('validates amounts as whole VND', () => {
    expect(requestAmountError('')).toBeDefined();
    expect(requestAmountError('0')).toBeDefined();
    expect(requestAmountError('12.5')).toBeDefined();
    expect(requestAmountError('50000')).toBeUndefined();
  });
});

describe('requests inbox', () => {
  const actions = (mutateAsync = jest.fn().mockResolvedValue({})) => jest.mocked(useRequestAction).mockReturnValue({ mutateAsync } as never);

  it('shows skeletons while loading', async () => {
    actions(); list(undefined);
    const { queryByText } = await renderScreen(<RequestsScreen />);
    expect(queryByText('No requests for you')).toBeNull();
    expect(queryByText('Requests could not be loaded.')).toBeNull();
  });

  it('shows an error state with retry', async () => {
    actions(); list(undefined, { isPending: false, isError: true });
    const { getByText } = await renderScreen(<RequestsScreen />);
    expect(getByText('Requests could not be loaded.')).toBeTruthy();
  });

  it('shows an empty state', async () => {
    actions(); list([]);
    const { getByText } = await renderScreen(<RequestsScreen />);
    expect(getByText('No requests for you')).toBeTruthy();
  });

  it('accepts a request and continues to Send with it prefilled', async () => {
    const mutateAsync = jest.fn().mockResolvedValue({});
    actions(mutateAsync); list([incoming]);
    const { getByText } = await renderScreen(<RequestsScreen />);
    await fireEvent.press(getByText('Accept and pay'));
    await waitFor(() => expect(router.push).toHaveBeenCalledWith({ pathname: '/wallet/send', params: { amount: '50000', phone: '0901234123', note: 'Lunch' } }));
    expect(mutateAsync).toHaveBeenCalledWith('r1');
  });

  it('declines without leaving the inbox and reports a conflict', async () => {
    const { ApiError } = jest.requireActual('@/lib/api');
    const mutateAsync = jest.fn().mockRejectedValue(new ApiError(409, { title: 'Conflict' }));
    actions(mutateAsync); list([incoming]);
    const { getByText, findByText } = await renderScreen(<RequestsScreen />);
    await fireEvent.press(getByText('Decline'));
    expect(await findByText('This request was already answered. Pull to refresh.')).toBeTruthy();
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('new request', () => {
  it('creates a request for a contact and shows the success state', async () => {
    const mutateAsync = jest.fn().mockResolvedValue({});
    jest.mocked(useCreateRequest).mockReturnValue({ mutateAsync, isPending: false } as never);
    jest.mocked(useContacts).mockReturnValue({ data: [incoming.counterparty], isLoading: false, isError: false, refetch: jest.fn() } as never);
    const { getByText, getByLabelText, findByText } = await renderScreen(<NewRequestScreen />);
    await fireEvent.press(getByText('Lan Tran'));
    await fireEvent.press(getByLabelText('Enter 50000'));
    await fireEvent.press(getByText('Send request'));
    expect(await findByText('Request sent')).toBeTruthy();
    expect(mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ fromUserId: 'u2', amount: '50000', note: '' }));
  });

  it('finds a person by phone when there are no contacts', async () => {
    const api = jest.requireMock('@/lib/api');
    api.apiRequest.mockResolvedValueOnce(incoming.counterparty);
    jest.mocked(useCreateRequest).mockReturnValue({ mutateAsync: jest.fn(), isPending: false } as never);
    jest.mocked(useContacts).mockReturnValue({ data: [], isLoading: false, isError: false, refetch: jest.fn() } as never);
    const { getByText, getByLabelText, findByText } = await renderScreen(<NewRequestScreen />);
    await fireEvent.changeText(getByLabelText('Phone number'), '0901234123');
    await fireEvent.press(getByText('Find person'));
    expect(await findByText('Lan Tran')).toBeTruthy();
    expect(api.apiRequest).toHaveBeenCalledWith('/wallets/recipients/lookup?q=0901234123');
  });

  it('shows a hint without contacts', async () => {
    jest.mocked(useCreateRequest).mockReturnValue({ mutateAsync: jest.fn(), isPending: false } as never);
    jest.mocked(useContacts).mockReturnValue({ data: [], isLoading: false, isError: false, refetch: jest.fn() } as never);
    const { getByText } = await renderScreen(<NewRequestScreen />);
    expect(getByText('People you send money to will show up here.')).toBeTruthy();
  });
});
