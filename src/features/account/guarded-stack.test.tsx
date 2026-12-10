import { render } from '@testing-library/react-native';
import { useAuthGuard } from '@/lib/auth-guard';
import { useAccountKind } from '@/lib/staff';
import { GuardedStack } from './GuardedStack';

jest.mock('expo-router', () => {
  const { Text: T } = jest.requireActual<typeof import('react-native')>('react-native');
  const Stack = Object.assign(function Stack() { return <T>shopper navigator</T>; }, { Screen: () => null });
  return { Stack };
});
jest.mock('@/lib/auth-guard', () => ({ useAuthGuard: jest.fn(() => false) }));
jest.mock('@/lib/staff', () => ({ useAccountKind: jest.fn() }));
jest.mock('./StaffNotice', () => {
  const { Text: T } = jest.requireActual<typeof import('react-native')>('react-native');
  return { StaffNotice: function StaffNotice() { return <T>back office notice</T>; } };
});

describe('GuardedStack', () => {
  it('never mounts the shopper navigator for a staff account, so no route or deep link is reachable', async () => {
    jest.mocked(useAccountKind).mockReturnValue('staff');
    const screen = await render(<GuardedStack />);
    expect(screen.getByText('back office notice')).toBeTruthy();
    expect(screen.queryByText('shopper navigator')).toBeNull();
  });
  it('shows the navigator to shoppers and guests', async () => {
    for (const kind of ['shopper', 'guest'] as const) {
      jest.mocked(useAccountKind).mockReturnValue(kind);
      const screen = await render(<GuardedStack />);
      expect(screen.getByText('shopper navigator')).toBeTruthy();
      expect(screen.queryByText('back office notice')).toBeNull();
      await screen.unmount();
    }
  });
  it('hides routes behind a checking overlay until the account is known', async () => {
    jest.mocked(useAccountKind).mockReturnValue('checking');
    jest.mocked(useAuthGuard).mockReturnValue(false);
    const screen = await render(<GuardedStack />);
    expect(screen.getByText('Checking your session…')).toBeTruthy();
  });
});
