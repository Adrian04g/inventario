// src/features/quick/QuickCard.jsx
import { memo } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { formatCOP } from '../../domain/format';
import { colors, font, radius, space } from '../../theme';

export const CARD_HEIGHT = 172;

export const QuickCard = memo(function QuickCard({ product, quantity, warn, width, onAdd, onRemove, onLongPress }) {
  return (
    <View style={[s.card, { width }, quantity > 0 && s.cardOn]}>
      <Pressable
        onPress={() => onAdd(product)}
        onLongPress={() => onLongPress(product)}
        delayLongPress={350}
        accessibilityRole="button"
        accessibilityLabel={`${product.nombre}, ${formatCOP(product.precio_venta)}, inventario ${product.stock_actual} ${product.unidad}. Toca para sumar uno, mantén presionado para escribir la cantidad.`}
        style={s.details}
      >
        <View style={s.detailsRow}>
          <View style={s.textDetails}>
            <Text style={s.name} numberOfLines={2}>{product.nombre}</Text>
            <Text style={s.price}>{formatCOP(product.precio_venta)}</Text>
            <Text style={s.stock}>Stock: {product.stock_actual} {product.unidad}</Text>
            {warn ? <Text style={s.warn}>Solo hay {product.stock_actual}</Text> : null}
          </View>
          {product.foto_url ? (
            <Image source={{ uri: product.foto_url }} style={s.productImage} resizeMode="cover" accessible={false} />
          ) : null}
        </View>
      </Pressable>
      {quantity > 0 ? (
        <View style={s.stepper}>
          <Pressable onPress={() => onRemove(product)} style={s.stepBtn} accessibilityLabel="Quitar uno">
            <Text style={s.stepTxt}>−</Text>
          </Pressable>
          <Text style={s.qty}>{quantity}</Text>
          <Pressable onPress={() => onAdd(product)} style={s.stepBtn} accessibilityLabel="Sumar uno">
            <Text style={s.stepTxt}>+</Text>
          </Pressable>
        </View>
      ) : (
        <Pressable onPress={() => onAdd(product)} style={s.addBtn} accessibilityRole="button" accessibilityLabel={`Sumar ${product.nombre}`}>
          <Text style={s.addTxt}>+ Agregar</Text>
        </Pressable>
      )}
    </View>
  );
});

const s = StyleSheet.create({
  card: {
    height: CARD_HEIGHT, backgroundColor: colors.card, borderRadius: radius.md, padding: space.md,
    borderWidth: 2, borderColor: colors.border, marginBottom: space.md,
  },
  cardOn: { borderColor: colors.primary, backgroundColor: colors.okBg },
  details: { flex: 1 },
  detailsRow: { flex: 1, flexDirection: 'row', gap: space.sm },
  textDetails: { flex: 1, minWidth: 0 },
  name: { fontSize: font.body, fontWeight: '700', color: colors.text },
  price: { fontSize: font.small, fontWeight: '700', color: colors.primary, marginTop: 2 },
  stock: { fontSize: 13, color: colors.muted, marginTop: 2 },
  warn: { fontSize: 13, fontWeight: '700', color: colors.warnText },
  productImage: { width: 48, height: 48, borderRadius: radius.sm, backgroundColor: colors.border },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  stepTxt: { color: colors.white, fontSize: 28, fontWeight: '700', lineHeight: 32 },
  qty: { fontSize: font.title, fontWeight: '800', color: colors.text },
  addBtn: { minHeight: 44, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  addTxt: { color: colors.white, fontSize: font.body, fontWeight: '700' },
});