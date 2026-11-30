// src/components/Button.jsx
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { colors, font, radius } from '../theme';

export function Button({ title, onPress, loading = false, disabled = false, variant = 'primary' }) {
  const off = disabled || loading;
  const secondary = variant === 'secondary';
  return (
    <Pressable
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityState={{ disabled: off }}
      style={({ pressed }) => [s.base, secondary ? s.secondary : s.primary, off && s.off, pressed && s.pressed]}
    >
      {loading ? <ActivityIndicator color={secondary ? colors.primary : colors.white} />
        : <Text style={[s.text, secondary && { color: colors.primary }]}>{title}</Text>}
    </Pressable>
  );
}

const s = StyleSheet.create({
  base: { minHeight: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  primary: { backgroundColor: colors.primary },
  secondary: { backgroundColor: colors.white, borderWidth: 2, borderColor: colors.primary },
  off: { opacity: 0.5 },
  pressed: { opacity: 0.85 },
  text: { color: colors.white, fontSize: font.body, fontWeight: '700' },
});