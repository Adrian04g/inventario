// src/features/quick/QuantityModal.jsx   (mantener presionado: cantidades grandes)
import { useEffect, useState } from 'react';
import { Modal, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button } from '../../components/Button';
import { colors, font, radius, space } from '../../theme';

export function QuantityModal({ product, initial, onConfirm, onClose }) {
  const [value, setValue] = useState('');
  useEffect(() => { setValue(initial ? String(initial) : ''); }, [initial, product]);

  return (
    <Modal visible={!!product} transparent animationType="fade" onRequestClose={onClose}>
      <View style={s.backdrop}>
        <View style={s.box}>
          <Text style={s.title} numberOfLines={2}>{product?.nombre}</Text>
          <Text style={s.hint}>¿Cuántas unidades? (0 para quitarlo)</Text>
          <TextInput
            autoFocus selectTextOnFocus keyboardType="number-pad" value={value}
            onChangeText={(t) => setValue(t.replace(/[^0-9]/g, ''))}
            style={s.input} accessibilityLabel="Cantidad"
          />
          <View style={s.row}>
            <View style={{ flex: 1 }}><Button title="Cancelar" variant="secondary" onPress={onClose} /></View>
            <View style={{ flex: 1 }}><Button title="Aceptar" onPress={() => onConfirm(Number(value) || 0)} /></View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: space.xl },
  box: { backgroundColor: colors.white, borderRadius: radius.lg, padding: space.xl },
  title: { fontSize: font.title, fontWeight: '800', color: colors.text },
  hint: { fontSize: font.small, color: colors.muted, marginTop: space.xs, marginBottom: space.lg },
  input: {
    minHeight: 64, borderWidth: 2, borderColor: colors.primary, borderRadius: radius.md,
    fontSize: 32, fontWeight: '800', textAlign: 'center', color: colors.text, marginBottom: space.lg,
  },
  row: { flexDirection: 'row', gap: space.md },
});