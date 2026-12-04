import { act, fireEvent, render } from '@testing-library/react-native';
import { onlineManager } from '@tanstack/react-query';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { brand } from '@/config/brand';
import { BrandBar, Screen } from './index';

const mockNavigate = jest.fn();
const mockPush = jest.fn();
let mockAuthenticated = true;
let mockUnread = 0;
let mockDemo = false;

jest.mock('expo-router', () => ({ ...jest.requireActual('expo-router'), useRouter: () => ({ navigate: mockNavigate, push: mockPush }) }));
jest.mock('@/lib/session', () => ({ ...jest.requireActual('@/lib/session'), useAuth: () => ({ authenticated: mockAuthenticated, initialized: true }) }));
jest.mock('@/lib/notifications', () => ({ ...jest.requireActual('@/lib/notifications'), useUnreadNotificationCount: () => mockUnread }));
jest.mock('@/lib/api', () => ({ ...jest.requireActual('@/lib/api'), isDemoBackend: () => mockDemo }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const renderWithInsets = (ui: React.ReactElement) => render(<SafeAreaProvider initialMetrics={metrics}>{ui}</SafeAreaProvider>);

beforeEach(() => { mockNavigate.mockClear(); mockPush.mockClear(); mockAuthenticated = true; mockUnread = 0; mockDemo = false; });

describe('BrandBar', () => {
  it('shows the app name and a bell that opens notifications', async () => {
    const view = await renderWithInsets(<BrandBar />);
    expect(view.getByText(brand.name)).toBeTruthy();
    expect(view.queryByText('Demo')).toBeNull();
    fireEvent.press(view.getByLabelText('Notifications'));
    expect(mockPush).toHaveBeenCalledWith('/notifications');
  });

  it('goes Home from the mark and name', async () => {
    const view = await renderWithInsets(<BrandBar />);
    fireEvent.press(view.getByLabelText(`${brand.name}, go to Home`));
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  it('shows the unread count on the bell', async () => {
    mockUnread = 3;
    const view = await renderWithInsets(<BrandBar />);
    expect(view.getByLabelText('Notifications, 3')).toBeTruthy();
  });

  it('tags the mock backend with Demo only', async () => {
    mockDemo = true;
    const view = await renderWithInsets(<BrandBar />);
    expect(view.getByText('Demo')).toBeTruthy();
  });

  it('hides the bell for guests', async () => {
    mockAuthenticated = false;
    const view = await renderWithInsets(<BrandBar />);
    expect(view.getByText(brand.name)).toBeTruthy();
    expect(view.queryByLabelText('Notifications')).toBeNull();
  });
});

describe('Screen topBar', () => {
  it('renders the bar before the offline banner and the content', async () => {
    const view = await renderWithInsets(<Screen topBar={<Text>TOPBAR</Text>}><Text>Body</Text></Screen>);
    await act(async () => { onlineManager.setOnline(false); });
    try {
      const json = JSON.stringify(view.toJSON());
      expect(json.indexOf('TOPBAR')).toBeLessThan(json.indexOf('offline'));
      expect(json.indexOf('offline')).toBeLessThan(json.indexOf('Body'));
    } finally {
      await act(async () => { onlineManager.setOnline(true); });
    }
  });

  it('renders as before without a topBar', async () => {
    const view = await renderWithInsets(<Screen><Text>Body</Text></Screen>);
    expect(view.getByText('Body')).toBeTruthy();
  });
});
