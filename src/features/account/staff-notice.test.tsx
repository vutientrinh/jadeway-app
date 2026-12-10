import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { webUrl } from '@/config/web';
import { logout } from '@/lib/api';
import { StaffNotice } from './StaffNotice';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@/lib/query-client', () => ({ queryClient: { clear: jest.fn() } }));
jest.mock('@/lib/api', () => ({ logout: jest.fn(() => Promise.resolve()) }));

const renderNotice = () => render(<QueryClientProvider client={new QueryClient()}><StaffNotice /></QueryClientProvider>);

describe('StaffNotice', () => {
  it('tells staff to use the web, copies the link and signs out', async () => {
    const screen = await renderNotice();
    expect(screen.getByText('This account is for the back office')).toBeTruthy();
    expect(screen.getByText(webUrl)).toBeTruthy();
    await fireEvent.press(screen.getByText('Copy link'));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(webUrl);
    await fireEvent.press(screen.getByText('Sign out'));
    expect(logout).toHaveBeenCalled();
  });
  it('offers no shopper navigation', async () => {
    const screen = await renderNotice();
    for (const label of ['Wallet', 'Orders', 'Cart', 'Home']) expect(screen.queryByText(label)).toBeNull();
  });
});
