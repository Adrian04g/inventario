// src/features/quick/QuickPurchaseScreen.jsx
import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useMutation, useQuery } from '@tanstack/react-query';
import { fetchProducts, fetchQuickProducts } from '../../api/products';
import { invalidarInventario } from '../../api/queryClient';
import { mensajeDeError } from '../../api/errors';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { OfflineBanner } from '../../components/OfflineBanner';
import { Toast } from '../../components/Toast';
import * as cart from '../../domain/cart';
import { useQuickCart } from '../../store/quickCart';
import { useOfflineSync as useOfflineSyncStore } from '../../store/offlineSync';
import { useSession } from '../../store/session';
import { colors, font, space } from '../../theme';
import { useDebounce } from '../products/useDebounce';
import { QuantityModal } from './QuantityModal';
import { QuickCard } from './QuickCard';
import { saveQuick, undoQuick } from './quickService';
import { refreshOutboxSummary, retryOutboxNow } from '../../db/syncService';

export default function QuickPurchaseScreen() {
  const { items, add, remove, setQty, keepOnly } = useQuickCart();
  const user = useSession((state) => state.user);
  const owner = { userId: user?.id, businessId: user?.business?.id };
  const isConnected = useOfflineSyncStore((state) => state.isConnected);
  const isSyncing = useOfflineSyncStore((state) => state.isSyncing);
  const pending = useOfflineSyncStore((state) => state.pending);
  const failed = useOfflineSyncStore((state) => state.failed);
  const failedItems = useOfflineSyncStore((state) => state.failedItems);
  const warnings = useOfflineSyncStore((state) => state.warnings);
  const syncError = useOfflineSyncStore((state) => state.error);
  const { width: ancho } = useWindowDimensions();
  const cardWidth = (ancho - space.lg * 2 - space.md) / 2;

  const [text, setText] = useState('');
  const search = useDebounce(text.trim());
  const [qtyFor, setQtyFor] = useState(null);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState('');
  const hideToast = useCallback(() => setToast(null), []);

  const quick = useQuery({
    queryKey: ['quick-products', owner.businessId],
    queryFn: () => fetchQuickProducts({ businessId: owner.businessId }),
    networkMode: 'always',
  });
  const found = useQuery({
    queryKey: ['product-search', owner.businessId, search],
    queryFn: () => fetchProducts({ search, businessId: owner.businessId }).then((d) => d.results),
    networkMode: 'always',
    enabled: search.length > 0,
  });
  const active = search ? found : quick;

  const save = useMutation({
    mutationFn: () => saveQuick({ lines: cart.lines(items), owner }),
    networkMode: 'always',
    onSuccess: ({ movements }) => {
      keepOnly([]);
      setToast({
        ids: movements.map((movement) => movement.id),
        message: isConnected === false
          ? 'Venta guardada en este teléfono.'
          : 'Venta guardada. Sincronizando...',
      });
    },
    onError: (e) => setError(mensajeDeError(e)),
  });

  const undo = useMutation({
    mutationFn: (ids) => undoQuick(ids, owner),
    onSuccess: (res) => {
      if (res.serverUndone) invalidarInventario();
      refreshOutboxSummary(owner).catch((e) => setError(mensajeDeError(e)));
      const errorMessage = res.rejected[0]?.detail;
      const retryableIds = res.rejected.filter((item) => item.retryable).map((item) => item.id);
      setToast({
        ...(retryableIds.length ? { ids: retryableIds } : {}),
        message: errorMessage
          ? `No se pudo deshacer: ${errorMessage}`
          : 'Listo, se deshizo.',
      });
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
      <OfflineBanner
        connected={isConnected}
        syncing={isSyncing}
        pending={pending}
        failed={failed}
        failedItems={failedItems}
        warnings={warnings}
        error={syncError}
        onRetry={() => retryOutboxNow(owner).catch((e) => setError(mensajeDeError(e)))}
      />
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
          actionLabel={toast.ids?.length ? 'Deshacer' : undefined}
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