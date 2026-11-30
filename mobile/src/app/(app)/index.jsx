// app/(app)/index.jsx  (Inicio)
import { StyleSheet, Text, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { fetchStockSummary } from '../../api/products';
import { useSession } from '../../store/session';
import { colors, font, radius, space } from '../../theme';

function Tarjeta({ numero, texto, bg, fg }) {
  return (
    <View style={[s.card, { backgroundColor: bg }]}>
      <Text style={[s.numero, { color: fg }]}>{numero ?? '–'}</Text>
      <Text style={[s.cardText, { color: fg }]}>{texto}</Text>
    </View>
  );
}

export default function Inicio() {
  const user = useSession((st) => st.user);
  const { data } = useQuery({ queryKey: ['stock-summary'], queryFn: fetchStockSummary });

  return (
    <View style={s.screen}>
      <Text style={s.hola}>Hola, {user?.first_name}</Text>
      <Text style={s.negocio}>{user?.business?.nombre}</Text>
      <View style={s.row}>
        <Tarjeta numero={data?.bajo} texto="se están acabando" bg={colors.warnBg} fg={colors.warnText} />
        <Tarjeta numero={data?.agotado} texto="agotados" bg={colors.dangerBg} fg={colors.dangerText} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: space.xl, backgroundColor: colors.bg },
  hola: { fontSize: font.big, fontWeight: '800', color: colors.text },
  negocio: { fontSize: font.body, color: colors.muted, marginBottom: space.xl },
  row: { flexDirection: 'row', gap: space.md },
  card: { flex: 1, borderRadius: radius.lg, padding: space.lg },
  numero: { fontSize: 36, fontWeight: '800' },
  cardText: { fontSize: font.body, fontWeight: '600' },
});