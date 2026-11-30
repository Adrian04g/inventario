// app/(app)/mas.jsx
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button } from '../../components/Button';
import { useSession } from '../../store/session';
import { colors, font, space } from '../../theme';

const ROLES = { OWNER: 'Propietario', OPERATOR: 'Operador' };

export default function Mas() {
  const user = useSession((s) => s.user);
  const signOut = useSession((s) => s.signOut);

  const confirmar = () =>
    Alert.alert('¿Cerrar sesión?', 'Tendrás que volver a entrar con tu correo.', [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Cerrar sesión', style: 'destructive', onPress: signOut },
    ]);

  return (
    <View style={s.screen}>
      <Text style={s.nombre}>{user?.first_name}</Text>
      <Text style={s.dato}>{user?.email}</Text>
      <Text style={s.dato}>{ROLES[user?.rol]} en {user?.business?.nombre}</Text>
      <View style={{ marginTop: space.xl }}>
        <Button title="Cerrar sesión" variant="secondary" onPress={confirmar} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, padding: space.xl, backgroundColor: colors.bg },
  nombre: { fontSize: font.big, fontWeight: '800', color: colors.text },
  dato: { fontSize: font.body, color: colors.muted, marginTop: space.xs },
});