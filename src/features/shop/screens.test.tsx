import { act, fireEvent, render } from '@testing-library/react-native';
import type { CheckoutQuote, PaymentIntent, ProductSummary } from './types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useAddresses, useCancelPayment, useCart, useCategories, useCheckout, useConfirmPayment, useCreateAddress, useHome, useOrderList, usePaymentIntent, useProducts, useQuote, useRetryPayment, useSimulatePayment } from './api';
import { CheckoutScreen, OrderSuccessScreen, PaymentScreen, SearchScreen } from './screens';

jest.mock('./api', () => ({
  useCancelPayment: jest.fn(), useConfirmPayment: jest.fn(), useOrderList: jest.fn(),
  usePaymentIntent: jest.fn(), useRetryPayment: jest.fn(), useSimulatePayment: jest.fn(),
  useCategories: jest.fn(), useHome: jest.fn(), useProducts: jest.fn(),
  useAddresses: jest.fn(), useCart: jest.fn(), useCheckout: jest.fn(), useCreateAddress: jest.fn(), useQuote: jest.fn(),
}));

jest.mock('expo-router', () => ({
  useLocalSearchParams: jest.fn(),
  useRouter: jest.fn(),
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
}));

jest.mock('expo-haptics', () => ({ notificationAsync: jest.fn(), NotificationFeedbackType: { Success: 'success' } }));

const mockReplace = jest.fn();
const mockPush = jest.fn();
const mockRetryPayment = jest.fn();
const router = { push: mockPush, replace: mockReplace, back: jest.fn() };
const seller = { id: 'seller-1', slug: 'shop', name: 'Test shop', location: 'HCMC', rating: '4.8' };
function pendingIntent(status: PaymentIntent['status']): PaymentIntent {
  return { id: 'intent-1', parentOrderId: 'parent-1', orderNumber: 'ORD-1', method: 'WALLET', status, amount: '50000', expiresAt: new Date(Date.now() + 60_000).toISOString() };
}

function configurePaymentMocks(intent: PaymentIntent) {
  jest.mocked(useLocalSearchParams).mockReturnValue({ intentId: intent.id, parentOrderId: intent.parentOrderId, orderNumber: intent.orderNumber, total: intent.amount, sellerOrders: '' } as never);
  jest.mocked(usePaymentIntent).mockReturnValue({ data: intent, isLoading: false, isError: false, refetch: jest.fn() } as never);
  jest.mocked(useCancelPayment).mockReturnValue({ mutate: jest.fn(), isPending: false } as never);
  jest.mocked(useConfirmPayment).mockReturnValue({ mutate: jest.fn(), isPending: false } as never);
  jest.mocked(useRetryPayment).mockReturnValue({ mutate: mockRetryPayment, isPending: false } as never);
  jest.mocked(useSimulatePayment).mockReturnValue({ mutate: jest.fn(), isPending: false } as never);
  jest.mocked(useOrderList).mockReturnValue({ data: { content: [] }, isLoading: false, isError: false, refetch: jest.fn() } as never);
  jest.mocked(useRouter).mockReturnValue(router as never);
}

/** Illustrations are decorative (hidden from assistive tech), so queries must opt in to see them. */
const hidden = { includeHiddenElements: true };

describe('shopping screen flows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useRouter).mockReturnValue(router as never);
  });

  it('quotes without a voucher and places a wallet order above the Send limit', async () => {
    const mutateQuote = jest.fn();
    const placeOrder = jest.fn();
    const quote: CheckoutQuote = {
      groups: [{ seller, subtotal: '2100000', items: [], shippingOptions: [{ id: 'standard', name: 'Standard', fee: '0', etaDays: 2 }], selectedShippingOptionId: 'standard', shippingFee: '0' }],
      itemsTotal: '2100000', shippingTotal: '0', discount: '0', total: '2100000', walletAvailable: '3000000', warnings: [],
    };
    jest.mocked(useLocalSearchParams).mockReturnValue({ cartItemIds: '["cart-1"]' } as never);
    jest.mocked(useCart).mockReturnValue({} as never);
    jest.mocked(useAddresses).mockReturnValue({ data: [{ id: 'address-1', isDefault: true, recipient: 'Shopper', phone: '0900000010', address: 'Delivery address' }] } as never);
    jest.mocked(useCreateAddress).mockReturnValue({} as never);
    jest.mocked(useCheckout).mockReturnValue({ mutate: placeOrder } as never);
    jest.mocked(useQuote).mockReturnValue({ mutate: mutateQuote, isError: true, error: new Error('Quote unavailable') } as never);
    const view = await render(<CheckoutScreen />);
    await fireEvent.press(view.getByRole('button', { name: 'Try again' }));
    expect(mutateQuote.mock.calls).toEqual([
      [{ cartItemIds: ['cart-1'], addressId: 'address-1' }],
      [{ cartItemIds: ['cart-1'], addressId: 'address-1' }],
    ]);

    jest.mocked(useQuote).mockReturnValue({ data: quote, mutate: mutateQuote } as never);
    await view.rerender(<CheckoutScreen />);
    expect(view.queryByText('Voucher code')).toBeNull();
    expect(view.queryByText(/limit/i)).toBeNull();
    expect(view.getByRole('radio', { name: 'Wallet', checked: true })).toBeEnabled();
    await fireEvent.press(view.getByRole('button', { name: 'Place order' }));
    expect(placeOrder).toHaveBeenCalledWith({
      input: { cartItemIds: ['cart-1'], addressId: 'address-1', shippingOptionIds: { 'seller-1': 'standard' }, paymentMethod: 'WALLET', notes: {} },
      idempotencyKey: expect.any(String),
    }, expect.anything());
  });

  it('shows idle search placeholders, retries each failed section and hides empty results', async () => {
    const trending = jest.fn();
    const deals = jest.fn();
    jest.mocked(useLocalSearchParams).mockReturnValue({} as never);
    jest.mocked(useCategories).mockReturnValue({ data: [] } as never);
    const setIdleState = (state: { isPending?: boolean; isError?: boolean }) => {
      jest.mocked(useProducts).mockImplementation((params) => (params.sort === 'best_selling'
        ? { ...state, refetch: trending } : {}) as never);
      jest.mocked(useHome).mockReturnValue({ ...state, refetch: deals } as never);
    };
    setIdleState({ isPending: true });
    const view = await render(<SearchScreen />);
    expect(view.getAllByLabelText('Loading').length).toBeGreaterThan(1);
    expect(view.getByText('Trending')).toBeTruthy();
    expect(view.getByText('Deals today')).toBeTruthy();

    setIdleState({ isError: true });
    await view.rerender(<SearchScreen />);
    expect(view.getByText('Could not load trending products.')).toBeTruthy();
    expect(view.getByText("Could not load today's deals.")).toBeTruthy();
    for (const button of view.getAllByRole('button', { name: 'Try again' })) await fireEvent.press(button);
    expect(trending).toHaveBeenCalledTimes(1);
    expect(deals).toHaveBeenCalledTimes(1);

    jest.mocked(useProducts).mockImplementation((params) => (params.sort === 'best_selling'
      ? { data: { pages: [{ content: [] }] } } : {}) as never);
    jest.mocked(useHome).mockReturnValue({ data: { deals: [] } } as never);
    await view.rerender(<SearchScreen />);
    expect(view.queryByText('Trending')).toBeNull();
    expect(view.queryByText('Deals today')).toBeNull();
  });

  it.each([true, false])('keeps the cached outcome after an idle search refetch fails (has products: %s)', async (populated) => {
    const product: ProductSummary = {
      id: 'p1', slug: 'lamp', name: 'Desk lamp', imageUrl: '', price: '150000',
      rating: '4.8', ratingCount: 5, soldCount: 10, seller, inStock: true,
    };
    const trending = populated ? [product] : [];
    const deals = populated ? [{ ...product, id: 'p2', slug: 'fan', name: 'Desk fan' }] : [];
    jest.mocked(useLocalSearchParams).mockReturnValue({} as never);
    jest.mocked(useCategories).mockReturnValue({ data: [] } as never);
    const setRefetchError = (isError: boolean) => {
      jest.mocked(useProducts).mockImplementation((params) => (params.sort === 'best_selling'
        ? { isError, data: { pages: [{ content: trending }] } } : {}) as never);
      jest.mocked(useHome).mockReturnValue({ isError, data: { deals } } as never);
    };
    setRefetchError(false);
    const view = await render(<SearchScreen />);
    setRefetchError(true);
    await view.rerender(<SearchScreen />);

    expect(Boolean(view.queryByText('Desk lamp'))).toBe(populated);
    expect(Boolean(view.queryByText('Desk fan'))).toBe(populated);
    expect(Boolean(view.queryByText('Trending'))).toBe(populated);
    expect(Boolean(view.queryByText('Deals today'))).toBe(populated);
    expect(view.queryByRole('button', { name: 'Try again' })).toBeNull();
  });

  it('moves a pending intent to the success route and renders the order success screen', async () => {
    configurePaymentMocks(pendingIntent('PROCESSING'));
    const view = await render(<PaymentScreen />);
    const succeeded = pendingIntent('SUCCEEDED');
    jest.mocked(usePaymentIntent).mockReturnValue({ data: succeeded, isLoading: false, isError: false, refetch: jest.fn() } as never);
    await view.rerender(<PaymentScreen />);
    expect(view.getByTestId('illustration-success-payment', hidden)).toBeTruthy();
    expect(mockReplace).toHaveBeenCalledWith(expect.objectContaining({ pathname: '/order-success', params: expect.objectContaining({ parentOrderId: 'parent-1', orderNumber: 'ORD-1' }) }));

    jest.mocked(useLocalSearchParams).mockReturnValue({ parentOrderId: 'parent-1', orderNumber: 'ORD-1', total: '50000', sellerOrders: JSON.stringify([{ id: 'seller-order-1', orderNumber: 'ORD-1-A', seller, total: '50000' }]) } as never);
    const successView = await render(<OrderSuccessScreen />);
    expect(successView.getByText('Order placed')).toBeTruthy();
    expect(successView.getByText('ORD-1-A')).toBeTruthy();
    expect(successView.getByTestId('illustration-success-order', hidden)).toBeTruthy();
  });

  it('shows the error scene when the whole payment screen fails to load, and retries', async () => {
    configurePaymentMocks(pendingIntent('PROCESSING'));
    const refetch = jest.fn();
    jest.mocked(usePaymentIntent).mockReturnValue({ data: undefined, isLoading: false, isError: true, error: new Error('Server unavailable'), refetch } as never);
    const view = await render(<PaymentScreen />);

    expect(view.getByTestId('illustration-error-generic', hidden)).toBeTruthy();
    expect(view.getByText('Server unavailable')).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('offers an alternate payment method after failure and reuses its retry key', async () => {
    const failed = { ...pendingIntent('FAILED'), failureReason: 'Bank transfer could not be confirmed.' };
    configurePaymentMocks(failed);
    const view = await render(<PaymentScreen />);
    const retryButton = view.getByText('Try VietQR instead');
    expect(view.getByText('Your items are still held until the payment window ends.')).toBeTruthy();
    expect(view.getByText(failed.failureReason)).toBeTruthy();
    await fireEvent.press(retryButton);
    await fireEvent.press(retryButton);

    expect(mockRetryPayment).toHaveBeenCalledTimes(2);
    const firstRequest = mockRetryPayment.mock.calls[0][0];
    const secondRequest = mockRetryPayment.mock.calls[1][0];
    expect(firstRequest).toEqual({ parentOrderId: 'parent-1', paymentMethod: 'VIETQR', idempotencyKey: expect.any(String) });
    expect(secondRequest.idempotencyKey).toBe(firstRequest.idempotencyKey);
  });

  it('shows the released items and both destinations after cancellation, without offering retry', async () => {
    configurePaymentMocks(pendingIntent('CREATED'));
    const cancel = jest.fn();
    jest.mocked(useCancelPayment).mockReturnValue({ mutate: cancel, isPending: false } as never);
    const view = await render(<PaymentScreen />);
    await fireEvent.press(view.getByRole('button', { name: 'Cancel payment' }));
    expect(cancel).toHaveBeenCalledWith('intent-1', expect.anything());

    configurePaymentMocks(pendingIntent('CANCELLED'));
    await view.rerender(<PaymentScreen />);
    expect(view.getByText('Payment cancelled')).toBeTruthy();
    expect(view.getByText('Nothing was charged. Your items were released.')).toBeTruthy();
    expect(view.queryByText(/Try .* instead/)).toBeNull();
    await fireEvent.press(view.getByRole('button', { name: 'Continue shopping' }));
    await fireEvent.press(view.getByRole('button', { name: 'View my orders' }));
    expect(mockReplace.mock.calls).toEqual([['/search'], ['/orders']]);
  });

  it('stops offering retry when a failed payment reaches its deadline', async () => {
    jest.useFakeTimers();
    try {
      configurePaymentMocks({ ...pendingIntent('FAILED'), expiresAt: new Date(Date.now() + 1000).toISOString() });
      const view = await render(<PaymentScreen />);
      expect(view.getByText('Try VietQR instead')).toBeTruthy();
      await act(() => { jest.advanceTimersByTime(1000); });
      expect(view.getByText('Payment window expired')).toBeTruthy();
      expect(view.queryByText('Try VietQR instead')).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  it('confirms a wallet OTP from the dev-code chip without typing', async () => {
    const otpIntent = { ...pendingIntent('REQUIRES_ACTION'), otpRequired: true, otpId: 'otp-1' } as PaymentIntent;
    configurePaymentMocks(otpIntent);
    const mockConfirm = jest.fn();
    jest.mocked(useConfirmPayment).mockReturnValue({ mutate: mockConfirm, isPending: false } as never);
    const view = await render(<PaymentScreen />);
    await fireEvent.press(view.getByRole('button', { name: 'Fill dev code 123456' }));
    expect(mockConfirm).toHaveBeenCalledWith(expect.objectContaining({ id: 'intent-1', otpId: 'otp-1', code: '123456', idempotencyKey: expect.any(String) }), expect.anything());
  });
});
