import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { lightTokens } from '@/theme/tokens';
import { CheckRow } from './auth';
import { OtpInput, QuantityStepper } from './index';

const style = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

type Json = { props?: { style?: unknown }; children?: unknown[] } | string;
function boxes(view: { toJSON: () => unknown }) {
  const found: Record<string, unknown>[] = [];
  const walk = (node: unknown) => {
    if (!node || typeof node === 'string') return;
    if (Array.isArray(node)) return node.forEach(walk);
    const json = node as Exclude<Json, string>;
    const flat = StyleSheet.flatten(json.props?.style as never) as Record<string, unknown> | undefined;
    if (flat?.height === 56) found.push(flat);
    json.children?.forEach(walk);
  };
  walk(view.toJSON());
  return found;
}

describe('auth controls on v3 tokens', () => {
  it('CheckRow is the shared Checkbox (≥ 44 pt row) and toggles', async () => {
    const onToggle = jest.fn();
    const view = await render(<CheckRow checked={false} onToggle={onToggle} title="Keep me signed in" description="On this device" />);
    const box = view.getByRole('checkbox', { name: 'Keep me signed in' });
    expect(style(box).minHeight).toBeGreaterThanOrEqual(44);
    await fireEvent.press(box);
    expect(onToggle).toHaveBeenCalled();
    expect(view.getByText('On this device')).toBeTruthy();
  });

  it('OTP boxes: field fill + fieldBorder at rest, ring border + soft glow on the active box, destructive on error', async () => {
    const view = await render(<OtpInput value="1" onChange={jest.fn()} autoFocus={false} />);
        expect(boxes(view)[3]).toMatchObject({ borderWidth: 1, borderColor: lightTokens.fieldBorder, backgroundColor: lightTokens.field });
    await fireEvent(view.getByTestId('otp-input'), 'focus');
    expect(boxes(view)[1]).toMatchObject({ borderWidth: 1, borderColor: lightTokens.ring });
    expect(String(boxes(view)[1].boxShadow)).toContain('0 0 4px rgba(0, 131, 132, 0.35)');
    const failed = await render(<OtpInput value="" onChange={jest.fn()} error autoFocus={false} />);
    expect(boxes(failed)[0]).toMatchObject({ borderColor: lightTokens.destructive, borderWidth: 1 });
  });

  it('QuantityStepper keys keep a 44 pt target and the control tokens', async () => {
    const onChange = jest.fn();
    const view = await render(<QuantityStepper value={2} onChange={onChange} />);
    const plus = view.getByRole('button', { name: 'Increase quantity' });
    expect(style(plus)).toMatchObject({ width: 44, height: 44, backgroundColor: lightTokens.field, borderColor: lightTokens.controlBorder });
    await fireEvent.press(plus);
    expect(onChange).toHaveBeenCalledWith(3);
  });
});
