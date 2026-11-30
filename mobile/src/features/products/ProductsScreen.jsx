// src/features/products/ProductsScreen.jsx
import { memo, useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { favoriteProduct, fetchProducts, unfavoriteProduct } from '../../api/products';
import { mensajeDeError } from '../../api/errors';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { StockBadge } from '../../components/StockBadge';
import { Toast } from '../../components/Toast';
import { formatCOP } from '../../domain/format';
import { useSession } from '../../store/session';
import { colors, font, space } from '../../theme';
import { useDebounce } from './useDebounce';
import { optimizarFavoritoEnCache } from './favoriteCache';

const ROW_HEIGHT = 72;

const ProductRow = memo(function ProductRow({ product, onToggleFavorite, favoritePending }) {
  return (
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <Text style={s.name} numberOfLines={1}>{product.nombre}</Text>
        <Text style={s.price}>{formatCOP(product.precio_venta)}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 4 }}>
        <Text style={s.stock}>{product.stock_actual} {product.unidad}</Text>
        <StockBadge estado={product.estado_stock} />
      </View>
      <Pressable
        onPress={() => onToggleFavorite(product)}
        disabled={favoritePending}
        accessibilityRole="button"
        accessibilityLabel={product.favorito ? 'Quitar de favoritos' : 'Marcar como favorito'}
        accessibilityState={{ selected: product.favorito, disabled: favoritePending }}
        style={s.favorite}
      >
        <Ionicons name={product.favorito ? 'star' : 'star-outline'} size={24}
          color={product.favorito ? '#E5A900' : colors.muted} />
      </Pressable>
    </View>
  );
});

export default function ProductsScreen() {
  const user = useSession((state) => state.user);
  const businessId = user?.business?.id;
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const search = useDebounce(text.trim());
  const [favoriteError, setFavoriteError] = useState(null);
  const hideFavoriteError = useCallback(() => setFavoriteError(null), []);

  const q = useInfiniteQuery({
    queryKey: ['products', businessId, { search }],
    queryFn: ({ pageParam }) => fetchProducts({ page: pageParam, search, businessId }),
    networkMode: 'always',
    initialPageParam: 1,
    getNextPageParam: (last, pages) => (last.next ? pages.length + 1 : undefined),
  });

  const toggleFavorite = useMutation({
    mutationFn: ({ productId, favorito }) =>
      favorito ? favoriteProduct(productId) : unfavoriteProduct(productId),
    onMutate: async ({ productId, favorito }) => {
      await queryClient.cancelQueries({ queryKey: ['products'] });
      const previousProducts = queryClient.getQueriesData({ queryKey: ['products'] });
      queryClient.setQueriesData({ queryKey: ['products'] }, (data) =>
        optimizarFavoritoEnCache(data, productId, favorito));
      return { previousProducts };
    },
    onError: (error, _variables, context) => {
      context?.previousProducts?.forEach(([queryKey, data]) => queryClient.setQueryData(queryKey, data));
      setFavoriteError(mensajeDeError(error));
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['products'] }),
  });

  const products = useMemo(() => q.data?.pages.flatMap((p) => p.results) ?? [], [q.data]);

  const renderItem = useCallback(({ item }) => (
    <ProductRow product={item} onToggleFavorite={(product) => {
      setFavoriteError(null);
      toggleFavorite.mutate({ productId: product.id, favorito: !product.favorito });
    }} favoritePending={toggleFavorite.isPending} />
  ), [toggleFavorite]);
  const keyExtractor = useCallback((item) => item.id, []);
  const getItemLayout = useCallback((_, i) => ({ length: ROW_HEIGHT, offset: ROW_HEIGHT * i, index: i }), []);
  const cargarMas = () => { if (q.hasNextPage && !q.isFetchingNextPage) q.fetchNextPage(); };

  return (
    <View style={s.screen}>
      {user?.rol === 'OWNER' ? (
        <View style={s.addButton}>
          <Button title="Nuevo producto" onPress={() => router.push('/nuevo-producto')} />
        </View>
      ) : null}
      <TextInput
        style={s.search}
        value={text}
        onChangeText={setText}
        placeholder="Buscar por nombre o código"
        placeholderTextColor={colors.muted}
        accessibilityLabel="Buscar productos"
        returnKeyType="search"
        autoCorrect={false}
      />
      {q.isPending ? (
        <ActivityIndicator style={{ marginTop: space.xl }} size="large" color={colors.primary} />
      ) : q.isError && products.length === 0 ? (
        <EmptyState title="No pudimos cargar tus productos" text={mensajeDeError(q.error)}
          actionLabel="Intentar de nuevo" onAction={q.refetch} />
      ) : (
        <FlatList
          data={products}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          getItemLayout={getItemLayout}
          initialNumToRender={12}
          windowSize={7}
          onEndReached={cargarMas}
          onEndReachedThreshold={0.5}
          refreshing={q.isRefetching && !q.isFetchingNextPage}
          onRefresh={q.refetch}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            search
              ? <EmptyState title="No encontramos ese producto" text="Revisa cómo está escrito o prueba con otra palabra." />
              : <EmptyState title="Aún no tienes productos" text="Cuando agregues el primero, aparecerá aquí." />
          }
          ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator style={{ margin: space.lg }} color={colors.primary} /> : null}
        />
      )}
      {favoriteError ? <Toast message={favoriteError} onHide={hideFavoriteError} duration={5000} /> : null}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  addButton: { marginHorizontal: space.lg, marginTop: space.lg },
  search: {
    minHeight: 48, margin: space.lg, paddingHorizontal: space.lg, borderRadius: 12, borderWidth: 1.5,
    borderColor: colors.border, backgroundColor: colors.white, fontSize: font.body, color: colors.text,
  },
  row: {
    height: ROW_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg,
    backgroundColor: colors.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border,
  },
  name: { fontSize: font.body, fontWeight: '700', color: colors.text },
  price: { fontSize: font.small, color: colors.muted, marginTop: 2 },
  stock: { fontSize: font.body, fontWeight: '700', color: colors.text },
  favorite: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', marginLeft: space.xs },
});