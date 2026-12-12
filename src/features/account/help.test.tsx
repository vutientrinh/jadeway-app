import { fireEvent, render } from '@testing-library/react-native';
import { useRouter } from 'expo-router';
import HelpScreen from '../../../app/(tabs)/me/help';

jest.mock('expo-router', () => ({ useRouter: jest.fn() }));

it('describes demo support honestly and opens My orders', async () => {
  const push = jest.fn();
  jest.mocked(useRouter).mockReturnValue({ push, back: jest.fn() } as never);
  const view = await render(<HelpScreen />);
  expect(view.getByText('This is a demo. No real support desk is connected.')).toBeTruthy();
  expect(view.queryByText(/one working day/)).toBeNull();
  await fireEvent.press(view.getByRole('button', { name: 'Go to my orders' }));
  expect(push).toHaveBeenCalledWith('/orders');
});
