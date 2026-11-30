// src/features/quick/QuickPurchaseScreen.jsx
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { fetchProducts, fetchQuickProducts } from '../../api/products';
import { undoMovements } from '../../api/movements';
import { invalidarInventario } from '../../api/queryClient';
import { mensajeDeError } from '../../api/errors';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { Toast } from '../../components/Toast';
import * as cart from '../../domain/cart';
import { useQuickCart } from '../../store/quickCart';
import { colors, font, space } from '../../theme';
import { useDebounce } from '../products/useDebounce';
import { QuantityModal } from './QuantityModal';
import { QuickCard } from './QuickCard';
import { saveQuick } from './quickService';

export default function QuickPurchaseScreen() {
  const { items, add, remove, setQty, keepOnly } = useQuickCart();
  const { width: ancho } = useWindowDimensions();
  const cardWidth = (ancho - space.lg * 2 - space.md) / 2;

  const [text, setText] = useState('');
  const search = useDebounce(text.trim());
  const [qtyFor, setQtyFor] = useState(null);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState('');
  const hideToast = useCallback(() => setToast(null), []);

  const quick = useQuery({ queryKey: ['quick-products'], queryFn: fetchQuickProducts });
  const found = useQuery({
    queryKey: ['product-search', search],
    queryFn: () => fetchProducts({ search }).then((d) => d.results),
    enabled: search.length > 0,
  });
  const active = search ? found : quick;

  const save = useMutation({
    mutationFn: () => saveQuick({ lines: cart.lines(items) }),
    onSuccess: ({ movements, accepted, rejected, warnings }) => {
      const rechazados = new Set(rejected.map((r) => r.id));
      keepOnly(movements.filter((m) => rechazados.has(m.id)).map((m) => m.productId));
      invalidarInventario();
      if (accepted.length) {
        setToast({
          ids: accepted,
          message: warnings.length ? 'Venta registrada. Ojo: algún producto quedó en negativo.' : 'Venta registrada',
        });
      }
      if (rejected.length) setError(`${rejected.length} producto(s) no se pudieron guardar: ${rejected[0].detail}`);
    },
    onError: (e) => setError(mensajeDeError(e)),
  });

  const undo = useMutation({
    mutationFn: (ids) => undoMovements(ids),
    onSuccess: (res) => {
      invalidarInventario();
      setToast({ message: res.rejected.length ? 'Ya no se pudo deshacer.' : 'Listo, se deshizo.' });
    },
    onError: (e) => setToast({ message: mensajeDeError(e) }),
  });

  const { products, units } = useMemo(() => cart.summary(items), [items]);

  const renderItem = useCallback(({ item }) => {
    const line = items[item.id];
    return (
      <QuickCard
        product={item} quantity={line?.quantity ?? 0} width={cardWidth}
        warn={line ? cart.exceedsStock(line) : false}
        onAdd={add} onRemove={remove} onLongPress={setQtyFor}
      />
    );
  }, [items, cardWidth, add, remove]);

  const keyExtractor = useCallback((p) => p.id, []);

  return (
    <View style={s.screen}>
      <TextInput
        style={s.search} value={text} onChangeText={setText} autoCorrect={false}
        placeholder="Buscar producto" placeholderTextColor={colors.muted} accessibilityLabel="Buscar producto"
      />

      {active.isPending && active.fetchStatus !== 'idle' ? (
        <ActivityIndicator style={{ marginTop: space.xl }} size="large" color={colors.primary} />
      ) : active.isError ? (
        <EmptyState title="No pudimos cargar los productos" text={mensajeDeError(active.error)}
          actionLabel="Intentar de nuevo" onAction={active.refetch} />
      ) : (
        <FlatList
          data={active.data ?? []} numColumns={2} renderItem={renderItem} keyExtractor={keyExtractor}
          columnWrapperStyle={{ gap: space.md }}
          contentContainerStyle={{ paddingHorizontal: space.lg, paddingTop: space.sm }}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <EmptyState title={search ? 'No encontramos ese producto' : 'Aún no tienes productos'}
              text={search ? 'Revisa cómo está escrito.' : 'Pídele al propietario que agregue el primero.'} />
          }
        />
      )}

      {error ? <Text style={s.error} accessibilityLiveRegion="polite">{error}</Text> : null}
      <View style={s.bar}>
        <Text style={s.summary}>
          {products === 0 ? 'Elige productos para registrar la venta'
            : `${products} producto${products === 1 ? '' : 's'}, ${units} unidad${units === 1 ? '' : 'es'}`}
        </Text>
        <Button
          title={products === 0 ? 'Registrar venta' : `Registrar venta · ${units}`}
          onPress={() => { setError(''); save.mutate(); }}
          loading={save.isPending} disabled={products === 0}
        />
      </View>

      <QuantityModal
        product={qtyFor} initial={qtyFor ? items[qtyFor.id]?.quantity : 0}
        onClose={() => setQtyFor(null)}
        onConfirm={(q) => { setQty(qtyFor, q); setQtyFor(null); }}
      />
      {toast ? (
        <Toast message={toast.message} onHide={hideToast}
          actionLabel={toast.ids ? 'Deshacer' : undefined}
          onAction={() => { const ids = toast.ids; setToast(null); undo.mutate(ids); }}
          duration={toast.ids ? 10000 : 4000} />
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  search: {
    minHeight: 48, marginHorizontal: space.lg, marginBottom: space.sm, paddingHorizontal: space.lg,
    borderRadius: 12, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.white,
    fontSize: font.body, color: colors.text,
  },
  error: { color: colors.dangerText, fontSize: font.small, paddingHorizontal: space.lg, paddingTop: space.sm },
  bar: { padding: space.lg, gap: space.sm, backgroundColor: colors.white, borderTopWidth: 1, borderTopColor: colors.border },
  summary: { fontSize: font.body, fontWeight: '600', color: colors.text, textAlign: 'center' },
});