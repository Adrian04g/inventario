import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, font, radius, space } from '../theme';

export function OfflineBanner({ connected, syncing, pending, failed, failedItems, warnings, error, onRetry }) {
  if (connected !== false && !syncing && !pending && !failed && !warnings.length && !error) return null;

  let message;
  if (connected === false) {
    message = pending
      ? `Sin internet: ${pending} venta(s) pendiente(s). Se guardan en este teléfono.`
      : 'Sin internet: las ventas se guardan en este teléfono.';
  } else if (syncing) {
    message = 'Sincronizando ventas guardadas...';
  } else if (failed) {
    const detail = failedItems[0]?.last_error;
    message = `${failed} venta(s) rechazadas.${detail ? ` ${detail}` : ''}`;
  } else if (warnings.length) {
    message = 'Venta sincronizada; uno o más productos quedaron con stock negativo.';
  } else {
    message = error
      ? `No se pudo sincronizar; se reintentará. ${error}`
      : `${pending} venta(s) esperando sincronización.`;
  }

  return (
    <View style={[s.banner, connected === false && s.offline]}>
      <Text style={s.message} accessibilityLiveRegion="polite">{message}</Text>
      {connected && pending > 0 && !syncing ? (
        <Pressable onPress={onRetry} style={s.retry} accessibilityRole="button"
          accessibilityLabel="Reintentar sincronización">
          <Text style={s.retryText}>Reintentar</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  banner: {
    flexDirection: 'row', alignItems: 'center', gap: space.sm, marginHorizontal: space.lg,
    marginTop: space.sm, paddingHorizontal: space.md, minHeight: 48, borderRadius: radius.md,
    backgroundColor: colors.warnBg,
  },
  offline: { backgroundColor: colors.warnBg },
  message: { flex: 1, color: colors.warnText, fontSize: font.small, fontWeight: '600', paddingVertical: space.sm },
  retry: { minHeight: 48, minWidth: 80, alignItems: 'center', justifyContent: 'center' },
  retryText: { color: colors.primary, fontSize: font.small, fontWeight: '800' },
});
