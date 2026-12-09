import { useState } from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { Button, Checkbox, IconButton, MenuItem, Radio, SegmentedControl, SelectField, Switch, Textarea, TextField } from './index';
import { darkTokens, lightTokens, radius } from '@/theme/tokens';

const style = (node: { props: { style?: unknown } }) => StyleSheet.flatten(node.props.style as never) as Record<string, unknown>;

describe('control tokens (parity with web index.css)', () => {
  it('holds the §4.1 values and the 6 / 10 / 16 radius scale', () => {
    expect(lightTokens).toMatchObject({ field: '#ffffff', controlBorder: '#c3d0d1', fieldBorder: '#a3b4b5', controlBorderHover: '#798a8c', primaryHover: '#005b59', primaryActive: '#004f4d' });
    expect(darkTokens).toMatchObject({ field: '#101a1c', controlBorder: '#3b4a4d', fieldBorder: '#46575a', controlBorderHover: '#5f6f72', primaryHover: '#78d4cc', primaryActive: '#4ab8af' });
    expect(radius).toEqual({ sm: 6, md: 10, lg: 16, full: 999 });
    expect(lightTokens.focusAlpha).toBe(0.35);
    expect(darkTokens.focusAlpha).toBe(0.45);
    expect(darkTokens.shadowXs).toBe('0 0 0 0 transparent');
  });
});

describe('Button', () => {
  it.each(['primary', 'secondary', 'soft', 'ghost', 'destructive', 'link'] as const)('%s is 48 pt tall (sm 40) and presses', async (variant) => {
    const onPress = jest.fn();
    const view = await render(<><Button title="Go" variant={variant} onPress={onPress} /><Button title="Small" variant={variant} size="sm" /></>);
    expect(style(view.getByRole(variant === 'link' ? 'link' : 'button', { name: 'Go' })).minHeight).toBe(48);
    expect(style(view.getByRole(variant === 'link' ? 'link' : 'button', { name: 'Small' })).minHeight).toBe(40);
    await fireEvent.press(view.getByText('Go'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('uses the v3 fills: primary / secondary at rest', async () => {
    const view = await render(<><Button title="Pay" /><Button title="Cancel" variant="secondary" /></>);
    expect(style(view.getByRole('button', { name: 'Pay' }))).toMatchObject({ backgroundColor: lightTokens.primary });
    expect(style(view.getByRole('button', { name: 'Cancel' }))).toMatchObject({ backgroundColor: lightTokens.field, borderColor: lightTokens.controlBorder, borderRadius: 10 });
  });

  it('does not press while disabled or loading, keeps the label, and is dimmed to 50% when disabled', async () => {
    const onPress = jest.fn();
    const view = await render(<><Button title="Off" disabled onPress={onPress} /><Button title="Busy" loading onPress={onPress} /></>);
    await fireEvent.press(view.getByText('Off'));
    await fireEvent.press(view.getByText('Busy'));
    expect(onPress).not.toHaveBeenCalled();
    expect(style(view.getByRole('button', { name: 'Off' })).opacity).toBe(0.5);
    expect(view.getByRole('button', { name: 'Busy' }).props['aria-busy'] ?? view.getByRole('button', { name: 'Busy' }).props.accessibilityState?.busy).toBeTruthy();
  });
});

describe('IconButton', () => {
  it('is a 48 pt square with radius md', async () => {
    const view = await render(<IconButton icon="Bell" accessibilityLabel="Notifications" />);
    expect(style(view.getByRole('button', { name: 'Notifications' }))).toMatchObject({ width: 48, height: 48, borderRadius: 10 });
  });
});

describe('fields', () => {
  it('error = destructive border + destructive glow, message below, still red while focused', async () => {
    const view = await render(<TextField label="Phone" error="Invalid number" />);
    const wrapper = () => style(view.getByLabelText('Phone').parent as never);
    expect(wrapper().borderColor).toBe(lightTokens.destructive);
    expect(String(wrapper().boxShadow)).toContain('0 0 4px rgba(186, 43, 40, 0.35)');
    await fireEvent(view.getByLabelText('Phone'), 'focus');
    expect(wrapper().borderColor).toBe(lightTokens.destructive);
    expect(view.getByText('Invalid number')).toBeTruthy();
  });

  it('read-only and disabled use the muted fill and no resting shadow', async () => {
    const view = await render(<><TextField label="RO" readOnly /><TextField label="Off" editable={false} /></>);
    for (const label of ['RO', 'Off']) {
      const wrapper = style(view.getByLabelText(label).parent as never);
      expect(wrapper.backgroundColor).toBe(lightTokens.muted);
      expect(wrapper.boxShadow).toBeUndefined();
    }
  });

  it('Textarea is a taller multiline field; leading and trailing slots render', async () => {
    const view = await render(<><Textarea label="Note" /><TextField label="Search" leading={<></>} trailing={<></>} /></>);
    expect(view.getByLabelText('Note').props.multiline).toBe(true);
    expect(style(view.getByLabelText('Note').parent as never).minHeight).toBe(112);
  });

  it('SelectField shows the value or the placeholder in the same field chrome and opens on press', async () => {
    const onPress = jest.fn();
    const view = await render(<><SelectField label="Method" value="Wallet" onPress={onPress} /><SelectField label="Bank" placeholder="Choose a bank" onPress={jest.fn()} /></>);
    expect(view.getByText('Wallet')).toBeTruthy();
    expect(view.getByText('Choose a bank')).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Method, Wallet' }));
    expect(onPress).toHaveBeenCalled();
  });
});

describe('SegmentedControl', () => {
  const items = [{ key: 'a', label: 'All', count: 4 }, { key: 'b', label: 'New' }];
  function Harness() {
    const [value, setValue] = useState('a');
    return <SegmentedControl items={items} selected={value} onChange={setValue} />;
  }

  it('renders one sliding indicator and moves the selection', async () => {
    const view = await render(<Harness />);
    expect(view.getAllByTestId('segmented-indicator', { includeHiddenElements: true })).toHaveLength(1);
    expect(view.getByRole('tab', { name: /All/ }).props.accessibilityState.selected).toBe(true);
    await fireEvent.press(view.getByRole('tab', { name: 'New' }));
    expect(view.getByRole('tab', { name: 'New' }).props.accessibilityState.selected).toBe(true);
  });
});

describe('selection controls and menus', () => {
  it('Checkbox, Radio and Switch toggle and have a ≥ 44 pt touch row', async () => {
    const onCheck = jest.fn(); const onRadio = jest.fn(); const onSwitch = jest.fn();
    const view = await render(<><Checkbox label="Save" checked={false} onChange={onCheck} /><Radio label="Fast" selected={false} onSelect={onRadio} /><Switch label="Alerts" value={false} onValueChange={onSwitch} /></>);
    for (const [role, name] of [['checkbox', 'Save'], ['radio', 'Fast'], ['switch', 'Alerts']] as const) {
      expect(style(view.getByRole(role, { name })).minHeight).toBeGreaterThanOrEqual(44);
      await fireEvent.press(view.getByRole(role, { name }));
    }
    expect(onCheck).toHaveBeenCalledWith(true);
    expect(onRadio).toHaveBeenCalled();
    expect(onSwitch).toHaveBeenCalledWith(true);
  });

  it('MenuItem is 48 pt with a trailing check when selected, and presses', async () => {
    const onPress = jest.fn();
    const view = await render(<MenuItem label="Wallet" selected onPress={onPress} />);
    expect(style(view.getByRole('menuitem', { name: 'Wallet' })).minHeight).toBe(48);
    expect(view.getByTestId('icon-Check')).toBeTruthy();
    await fireEvent.press(view.getByText('Wallet'));
    expect(onPress).toHaveBeenCalled();
  });
});
