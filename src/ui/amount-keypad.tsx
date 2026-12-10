import { useState, type Dispatch, type ReactNode, type SetStateAction } from 'react';
import { Text, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { glow, radius, type } from '@/theme/tokens';
import { PressableScale } from './controls';
import { Icon } from './icon';
import { useTokens } from '@/theme/theme';

/** Keypad key: no shared equivalent, so it keeps its own shape on the control tokens (field fill, controlBorder, ring glow on focus, pressed = darker + scale 0.98). */
function KeypadKey({ label, accessibilityLabel, onPress, children }: { label: string; accessibilityLabel: string; onPress: () => void; children: ReactNode }) {
  const colors = useTokens();
  const [focused, setFocused] = useState(false);
  return <PressableScale scaleTo={0.98} containerStyle={{ width: '32%' }} accessibilityRole="button" accessibilityLabel={accessibilityLabel} testID={`key-${label}`} onPress={onPress} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
    style={({ pressed }) => ({ minHeight: 52, borderRadius: radius.md, borderWidth: 1, borderColor: focused ? colors.ring : colors.controlBorder, backgroundColor: pressed ? colors.muted : colors.field, boxShadow: focused ? glow(colors.ring, colors) : undefined, alignItems: 'center', justifyContent: 'center' })}>
    {children}
  </PressableScale>;
}

export function AmountKeypad({ amount, setAmount, onEdit }: { amount: string; setAmount: Dispatch<SetStateAction<string>>; onEdit: () => void }) {
  const colors = useTokens();
  const press = (key: string) => {
    if (key === 'Clear') setAmount('');
    else if (key === 'Delete') setAmount((value) => value.slice(0, -1));
    else setAmount((current) => (current === '0' ? key : `${current}${key}`).replace(/^0+(?=\d)/, '').slice(0, 15));
    void Haptics.selectionAsync().catch(() => undefined);
    onEdit();
  };
  return <View accessibilityLabel={`Amount keypad, current amount ${amount || '0'}`} style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 8, justifyContent: 'space-between' }}>
    {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Clear', '0', 'Delete'].map((key) => <KeypadKey key={key} label={key} accessibilityLabel={key === 'Delete' ? 'Delete digit' : key === 'Clear' ? 'Clear amount' : key} onPress={() => press(key)}>
      {key === 'Delete' ? <Icon name="Delete" size={22} color={colors.foreground} /> : <Text style={{ color: colors.foreground, ...(key === 'Clear' ? type.small : type.h3), fontVariant: ['tabular-nums'] }}>{key}</Text>}
    </KeypadKey>)}
  </View>;
}
