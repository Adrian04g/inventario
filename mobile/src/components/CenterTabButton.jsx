// src/components/CenterTabButton.jsx   (el botón central, acción principal de la app)
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme';

export function CenterTabButton({ onPress, accessibilityState }) {
  const selected = accessibilityState?.selected;
  return (
    <View style={s.wrap}>
      <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Venta rápida"
        style={[s.btn, selected && s.btnOn]}>
        <Ionicons name="add" size={38} color={colors.white} />
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center' },
  btn: {
    width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, marginTop: -16,
    alignItems: 'center', justifyContent: 'center', elevation: 6,
    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 3 },
  },
  btnOn: { backgroundColor: '#14573F' },
});