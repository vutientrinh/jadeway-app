import { fireEvent, render } from '@testing-library/react-native';
import { ContactChips, InfoCard } from './index';

describe('InfoCard', () => {
  it('renders the title and every line', async () => {
    const view = await render(<InfoCard title="Before you send" items={[{ icon: 'ShieldCheck', text: 'Check the name.' }, { icon: 'Gauge', title: 'Limit', text: 'Up to 1.000.000 ₫.' }]} />);
    expect(view.getByText('Before you send')).toBeTruthy();
    expect(view.getByText('Check the name.')).toBeTruthy();
    expect(view.getByText('Limit')).toBeTruthy();
  });
  it('numbers the steps instead of drawing icons', async () => {
    const view = await render(<InfoCard numbered items={[{ icon: 'Bell', text: 'One' }, { icon: 'Bell', text: 'Two' }]} />);
    expect(view.getByText('1')).toBeTruthy();
    expect(view.getByText('2')).toBeTruthy();
  });
});

describe('ContactChips', () => {
  it('reports the pressed contact', async () => {
    const onPress = jest.fn();
    const view = await render(<ContactChips contacts={[{ userId: 'u1', maskedName: 'Tran B*', maskedPhone: '090***567' }]} onPress={onPress} />);
    await fireEvent.press(view.getByLabelText('Tran B*, 090***567'));
    expect(onPress).toHaveBeenCalledWith('u1');
  });
});
