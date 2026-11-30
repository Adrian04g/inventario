export function optimizarFavoritoEnCache(data, productId, favorito) {
  if (!data?.pages) return data;
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      results: page.results.map((product) =>
        product.id === productId ? { ...product, favorito } : product),
    })),
  };
}
