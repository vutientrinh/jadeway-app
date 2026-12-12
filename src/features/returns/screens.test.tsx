import { act, fireEvent, render } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { uploadFile } from '@/lib/uploads';
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReturnDetail } from './types';
import { useCancelReturn, useCreateReturn, useDeliveredOrders, useEscalateReturn, useReturn, useReturnMessage, useReturnable } from './api';
import { NewReturnScreen, ReturnDetailScreen } from './screens';

jest.mock('./api', () => ({
  useCancelReturn: jest.fn(), useCreateReturn: jest.fn(), useDeliveredOrders: jest.fn(), useEscalateReturn: jest.fn(), useReturn: jest.fn(), useReturnMessage: jest.fn(), useReturnable: jest.fn(),
}));
jest.mock('@/lib/uploads', () => ({ uploadFile: jest.fn() }));
jest.mock('expo-router', () => ({ useLocalSearchParams: jest.fn(), useRouter: jest.fn() }));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()), notificationAsync: jest.fn(() => Promise.resolve()), NotificationFeedbackType: { Success: 'success' } }));
jest.mock('expo-camera', () => ({ CameraView: 'CameraView', useCameraPermissions: () => [{ granted: false }, jest.fn()] }));

const idle = { mutate: jest.fn(), mutateAsync: jest.fn(), reset: jest.fn(), isPending: false, isError: false };
const seller = { id: 's1', slug: 'shop', name: 'Test shop', location: 'HCMC', rating: '4.8' };
const detail = (over: Partial<ReturnDetail>): ReturnDetail => ({
  id: 'r1', returnNumber: 'RET-1', orderId: 'o1', orderNumber: 'ORD-1', seller, status: 'REQUESTED', reason: 'DAMAGED', itemCount: 1, refundAmount: '150000', createdAt: '2026-12-01T00:00:00Z',
  items: [{ orderItemId: 'i1', name: 'Lamp', imageUrl: '', variantLabel: 'Black', unitPrice: '150000', quantity: 1 }], photos: [], refundTo: 'WALLET',
  timeline: [{ status: 'REQUESTED', at: '2026-12-01T00:00:00Z', actor: 'SHOPPER' }], messages: [], actions: ['CANCEL', 'MESSAGE'], ...over,
});

beforeEach(() => {
  jest.mocked(useRouter).mockReturnValue({ push: jest.fn(), replace: jest.fn(), back: jest.fn() } as never);
  for (const hook of [useCancelReturn, useCreateReturn, useEscalateReturn, useReturnMessage]) jest.mocked(hook).mockReturnValue(idle as never);
});

describe('ReturnDetailScreen', () => {
  it('offers withdraw while the seller has not decided and no escalation', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'r1' } as never);
    jest.mocked(useReturn).mockReturnValue({ data: detail({}), isLoading: false, isError: false, refetch: jest.fn() } as never);
    const screen = await render(<ReturnDetailScreen />);
    expect(screen.getByText('Waiting for the seller')).toBeTruthy();
    expect(screen.getByText('Withdraw request')).toBeTruthy();
    expect(screen.queryByText('Ask support to review')).toBeNull();
  });
  it('shows the evidence photos from the private-file urls ', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'r1' } as never);
    const file = (url: string) => ({ objectKey: 'return-evidence/a', name: 'a.jpg', contentType: 'image/jpeg', size: 10, url, expiresAt: '2026-12-10T10:00:00Z' });
    jest.mocked(useReturn).mockReturnValue({ data: detail({ photos: [file('http://x/api/_mock/uploads/u1'), file('http://x/second.jpg')] }), isLoading: false, isError: false } as never);
    const screen = await render(<ReturnDetailScreen />);
    expect(screen.getByText('2 photos attached')).toBeTruthy();
    expect(screen.getByLabelText('Return photo 1').props.source).toEqual({ uri: 'http://x/api/_mock/uploads/u1' });
    expect(screen.getByLabelText('Return photo 2').props.source).toEqual({ uri: 'http://x/second.jpg' });
  });
  it('shows the seller reason and the escalate action after a rejection', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'r1' } as never);
    jest.mocked(useReturn).mockReturnValue({ data: detail({ status: 'REJECTED', rejectionReason: 'Used item', actions: ['ESCALATE'] }), isLoading: false, isError: false, refetch: jest.fn() } as never);
    const screen = await render(<ReturnDetailScreen />);
    expect(screen.getByText('Used item')).toBeTruthy();
    expect(screen.getByText('Ask support to review')).toBeTruthy();
    expect(screen.queryByText('Withdraw request')).toBeNull();
  });
});

describe('NewReturnScreen', () => {
  it.each([true, false])('links to My orders when the picker has eligible orders: %s', async (eligible) => {
    const replace = jest.fn();
    jest.mocked(useRouter).mockReturnValue({ replace, back: jest.fn() } as never);
    jest.mocked(useLocalSearchParams).mockReturnValue({} as never);
    jest.mocked(useDeliveredOrders).mockReturnValue({
      isSuccess: true,
      data: { content: [{ id: 'o1', orderNumber: 'ORD-1', itemsPreview: [], itemCount: 1, seller, actions: eligible ? ['RETURN'] : [] }] },
    } as never);
    const screen = await render(<NewReturnScreen />);
    expect(Boolean(screen.queryByLabelText('Return items from order ORD-1'))).toBe(eligible);
    await fireEvent.press(screen.getByRole('button', { name: 'Go to my orders' }));
    expect(replace).toHaveBeenCalledWith('/orders');
  });

  const returnable = (over: object) => ({ data: { eligible: true, items: [{ orderItemId: 'i1', name: 'Lamp', imageUrl: '', variantLabel: '', unitPrice: '150000', maxQuantity: 2 }], ...over }, isLoading: false, isError: false, refetch: jest.fn() });
  it('explains why an order cannot be returned', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ order: 'o1' } as never);
    jest.mocked(useReturnable).mockReturnValue(returnable({ eligible: false, reason: 'Return window ended' }) as never);
    const screen = await render(<NewReturnScreen />);
    expect(screen.getByText('Return window ended')).toBeTruthy();
  });
  it('keeps Send return disabled until an item and a reason are chosen', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ order: 'o1' } as never);
    jest.mocked(useReturnable).mockReturnValue(returnable({}) as never);
    const screen = await render(<NewReturnScreen />);
    expect(screen.getByRole('button', { name: 'Send return' }).props.accessibilityState?.disabled).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Increase quantity'));
    await fireEvent.press(screen.getByText('Arrived damaged'));
    expect(screen.getByRole('button', { name: 'Send return' }).props.accessibilityState?.disabled).toBeFalsy();
  });
  it('uploads picked photos first and sends their references; waits while one is still uploading', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ order: 'o1' } as never);
    jest.mocked(useReturnable).mockReturnValue(returnable({}) as never);
    const create = { ...idle, mutateAsync: jest.fn(async () => ({ id: 'r9' })) };
    jest.mocked(useCreateReturn).mockReturnValue(create as never);
    let finish: (value: { uploadId: string; previewUrl: string }) => void = () => undefined;
    jest.mocked(uploadFile).mockImplementation(() => new Promise((resolve) => { finish = resolve; }));
    jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'file:///a.jpg', fileName: 'a.jpg', mimeType: 'image/jpeg', fileSize: 1000 }] } as never);
    const screen = await render(<NewReturnScreen />);
    await fireEvent.press(screen.getByLabelText('Increase quantity'));
    await fireEvent.press(screen.getByText('Arrived damaged'));
    await fireEvent.press(screen.getByLabelText('Choose photos from library'));
    expect(await screen.findByLabelText('Uploading photo 1')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Send return' }).props.accessibilityState?.disabled).toBeTruthy();
    await act(async () => { finish({ uploadId: 'u1', previewUrl: '' }); });
    expect(screen.getByRole('button', { name: 'Send return' }).props.accessibilityState?.disabled).toBeFalsy();
    await fireEvent.press(screen.getByRole('button', { name: 'Send return' }));
    expect(create.mutateAsync).toHaveBeenCalledWith(expect.objectContaining({ photos: [{ uploadId: 'u1' }] }));
  });
});
