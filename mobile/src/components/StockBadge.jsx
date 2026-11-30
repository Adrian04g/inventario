// src/components/StockBadge.jsx  (color + texto: nunca solo color)
import { StyleSheet, Text, View } from 'react-native';
import { colors, font } from '../theme';

const ESTADOS = {
  AGOTADO: { texto: 'Agotado', bg: colors.dangerBg, fg: colors.dangerText },
  BAJO: { texto: 'Se está acabando', bg: colors.warnBg, fg: colors.warnText },
  OK: { texto: 'Bien', bg: colors.okBg, fg: colors.okText },
};

export function StockBadge({ estado }) {
  const e = ESTADOS[estado] ?? ESTADOS.OK;
  return (
    <View style={[s.badge, { backgroundColor: e.bg }]}>
      <Text style={[s.text, { color: e.fg }]}>{e.texto}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  badge: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, alignSelf: 'flex-end' },
  text: { fontSize: 12, fontWeight: '700' },
});