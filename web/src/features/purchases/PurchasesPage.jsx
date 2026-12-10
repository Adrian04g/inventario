import { useState } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import AppLayout from '../../components/AppLayout';

const currency = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 2,
});
const dateTime = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function money(value) {
  return currency.format(Number(value) || 0);
}

export default function PurchasesPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [productInput, setProductInput] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [productSearchFocused, setProductSearchFocused] = useState(false);
  const [activeProductIndex, setActiveProductIndex] = useState(0);
  const [quantity, setQuantity] = useState('1');
  const [unitCost, setUnitCost] = useState('');
  const [supplier, setSupplier] = useState('');
  const [note, setNote] = useState('');
  const [items, setItems] = useState([]);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const purchases = useQuery({
    queryKey: ['purchases', page],
    queryFn: () => api.get('/purchases/', { params: { page } }).then((response) => response.data),
  });
  const suppliers = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => api.get('/suppliers/').then((response) => response.data),
  });
  const products = useInfiniteQuery({
    queryKey: ['purchase-product-search', search.trim()],
    queryFn: ({ pageParam }) => api.get('/products/', {
      params: { search: search.trim() || undefined, page: pageParam },
    }).then((response) => response.data),
    initialPageParam: 1,
    getNextPageParam: (lastPage, pages) => (lastPage.next ? pages.length + 1 : undefined),
    enabled: productSearchFocused,
  });

  const createPurchase = useMutation({
    mutationFn: (payload) => api.post('/purchases/', payload).then((response) => response.data),
    onSuccess: async () => {
      setItems([]);
      setNote('');
      setSupplier('');
      setSearch('');
      setProductInput('');
      setSelectedProduct(null);
      setQuantity('1');
      setUnitCost('');
      setPage(1);
      setError('');
      setNotice('Compra registrada y stock actualizado.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['purchases'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['purchase-product-search'] }),
      ]);
    },
    onError: (requestError) => {
      setNotice('');
      setError(errorMessage(requestError));
    },
  });

  const voidPurchase = useMutation({
    mutationFn: (id) => api.post(`/purchases/${id}/void/`).then((response) => response.data),
    onSuccess: async () => {
      setError('');
      setNotice('Compra anulada y movimientos de entrada revertidos.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['purchases'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
      ]);
    },
    onError: (requestError) => {
      setNotice('');
      setError(errorMessage(requestError));
    },
  });

  const productOptions = products.data?.pages.flatMap((pageData) => pageData.results) ?? [];
  const productDropdownOpen = productSearchFocused && !selectedProduct;
  const selectedProductAlreadyAdded = selectedProduct
    ? items.some((item) => item.product === selectedProduct.id)
    : false;
  const total = items.reduce((sum, item) => sum + item.cantidad * Number(item.costo_unitario), 0);

  function chooseProduct(product) {
    setSelectedProduct(product);
    setProductInput(product.nombre);
    setSearch('');
    setProductSearchFocused(false);
  }

  function handleProductSearchKeyDown(event) {
    if (event.key === 'Escape') {
      setProductSearchFocused(false);
      return;
    }
    if (event.key === 'Enter' && productDropdownOpen) {
      event.preventDefault();
      if (productOptions[activeProductIndex]) chooseProduct(productOptions[activeProductIndex]);
      return;
    }
    if (!productDropdownOpen || !productOptions.length) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveProductIndex((index) => Math.min(index + 1, productOptions.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveProductIndex((index) => Math.max(index - 1, 0));
    }
  }

  function addItem(event) {
    event.preventDefault();
    if (!selectedProduct || items.some((item) => item.product === selectedProduct.id)) return;
    const cantidad = Number(quantity);
    const costo = Number(unitCost);
    if (!Number.isInteger(cantidad) || cantidad < 1 || !Number.isFinite(costo) || costo < 0) {
      setError('Ingresa una cantidad entera positiva y un costo unitario válido.');
      return;
    }

    setItems((current) => [...current, {
      product: selectedProduct.id,
      nombre: selectedProduct.nombre,
      cantidad,
      costo_unitario: unitCost,
    }]);
    setSelectedProduct(null);
    setProductInput('');
    setSearch('');
    setProductSearchFocused(false);
    setQuantity('1');
    setUnitCost('');
    setError('');
    setNotice('');
  }

  function submitPurchase(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (!items.length) {
      setError('Agrega al menos un producto a la compra.');
      return;
    }
    createPurchase.mutate({
      supplier: supplier || null,
      nota: note.trim(),
      items: items.map(({ product, cantidad, costo_unitario }) => ({
        product,
        cantidad,
        costo_unitario,
      })),
    });
  }

  function confirmVoid(purchase) {
    if (window.confirm(`¿Anular la compra del ${dateTime.format(new Date(purchase.fecha))}? El stock y los movimientos asociados se revertirán.`)) {
      setError('');
      setNotice('');
      voidPurchase.mutate(purchase.id);
    }
  }

  const rows = purchases.data?.results ?? [];

  return (
    <AppLayout
      title="Abastecimiento"
      eyebrow="Stock entrante"
      description="Registra las compras a proveedores y consulta el historial de reposiciones."
      ownerOnly
    >
      {error ? <div className="load-error page-message" role="alert">{error}</div> : null}
      {notice ? <div className="form-notice page-message" role="status">{notice}</div> : null}

      <section className="panel purchase-form-panel">
        <div className="panel-heading">
          <div>
            <h2>Registrar compra</h2>
            <div className="panel-subtitle">Los productos agregados aumentan las existencias y actualizan el costo promedio.</div>
          </div>
        </div>
        <div className="panel-content">
          <form onSubmit={submitPurchase}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="purchase-supplier">Proveedor</label>
                <select id="purchase-supplier" value={supplier} onChange={(event) => setSupplier(event.target.value)}>
                  <option value="">Sin proveedor</option>
                  {(suppliers.data ?? []).map((item) => <option key={item.id} value={item.id}>{item.nombre}</option>)}
                </select>
                {suppliers.isError ? <small className="field-hint error-text">No se pudieron cargar los proveedores.</small> : null}
              </div>
              <div className="field">
                <label htmlFor="purchase-note">Nota (opcional)</label>
                <input id="purchase-note" value={note} maxLength={255} onChange={(event) => setNote(event.target.value)} placeholder="Ej. Reposición semanal" />
              </div>
            </div>

            <div className="form-section-label">Productos de la compra</div>
            <div className="form-grid purchase-item-entry">
              <div className="field">
                <label htmlFor="purchase-product-search">Producto</label>
                <div className="product-combobox">
                  <input
                    id="purchase-product-search"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-haspopup="listbox"
                    aria-expanded={productDropdownOpen}
                    aria-controls="purchase-product-options"
                    aria-describedby="purchase-product-hint"
                    aria-activedescendant={
                      productDropdownOpen && productOptions[activeProductIndex]
                        ? `purchase-product-option-${productOptions[activeProductIndex].id}`
                        : undefined
                    }
                    value={productInput}
                    onChange={(event) => {
                      const value = event.target.value;
                      setProductInput(value);
                      setSearch(value);
                      setSelectedProduct(null);
                      setActiveProductIndex(0);
                    }}
                    onFocus={() => {
                      if (selectedProduct) {
                        setSelectedProduct(null);
                        setProductInput('');
                        setSearch('');
                      }
                      setProductSearchFocused(true);
                      setActiveProductIndex(0);
                    }}
                    onBlur={() => setProductSearchFocused(false)}
                    onKeyDown={handleProductSearchKeyDown}
                    placeholder="Escribe para buscar y seleccionar"
                    autoComplete="off"
                  />
                  {productDropdownOpen ? (
                    <div className="product-combobox-menu" id="purchase-product-options" role="listbox" aria-label="Resultados de productos">
                      {products.isPending ? (
                        <div className="product-combobox-message" role="option" aria-disabled="true">Buscando productos…</div>
                      ) : products.isError ? (
                        <div className="product-combobox-message error-text" role="option" aria-disabled="true">No se pudieron cargar los productos.</div>
                      ) : products.isFetchingNextPage && !productOptions.length ? (
                        <div className="product-combobox-message" role="option" aria-disabled="true">Cargando más productos…</div>
                      ) : productOptions.length ? productOptions.map((product, index) => (
                        <div
                          id={`purchase-product-option-${product.id}`}
                          className={`product-combobox-option${index === activeProductIndex ? ' highlighted' : ''}`}
                          key={product.id}
                          role="option"
                          aria-selected={index === activeProductIndex}
                          onMouseDown={(event) => event.preventDefault()}
                          onMouseEnter={() => setActiveProductIndex(index)}
                          onClick={() => chooseProduct(product)}
                        >
                          <span>{product.nombre}</span>
                          <small>Stock: {product.stock_actual} {product.unidad}</small>
                        </div>
                      )) : (
                        <div className="product-combobox-message" role="option" aria-disabled="true">No hay coincidencias con esa búsqueda.</div>
                      )}
                    </div>
                  ) : null}
                  {productDropdownOpen && products.hasNextPage ? (
                    <button
                      type="button"
                      className="product-combobox-more"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => products.fetchNextPage()}
                      disabled={products.isFetchingNextPage}
                    >
                      {products.isFetchingNextPage ? 'Cargando…' : 'Cargar más productos'}
                    </button>
                  ) : null}
                  <small
                    id="purchase-product-hint"
                    className={`product-field-hint${selectedProductAlreadyAdded ? ' error-text' : ''}`}
                    aria-live="polite"
                  >
                    {selectedProductAlreadyAdded
                      ? 'Ese producto ya está agregado a la compra.'
                      : selectedProduct
                        ? `Seleccionado: ${selectedProduct.nombre} · Stock: ${selectedProduct.stock_actual} ${selectedProduct.unidad}`
                        : productDropdownOpen && products.isPending
                          ? 'Cargando productos…'
                        : search.trim()
                          ? 'Usa las flechas y Enter, o selecciona un resultado.'
                          : productDropdownOpen
                            ? 'Selecciona un producto o escribe para filtrar.'
                            : 'Haz clic para ver los productos o escribe para filtrar.'}
                  </small>
                </div>
              </div>
              <div className="field">
                <label htmlFor="purchase-quantity">Cantidad</label>
                <input id="purchase-quantity" type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              </div>
              <div className="field">
                <label htmlFor="purchase-unit-cost">Costo unitario</label>
                <input id="purchase-unit-cost" type="number" min="0" step="0.01" value={unitCost} onChange={(event) => setUnitCost(event.target.value)} placeholder="0.00" />
              </div>
            </div>
            <div className="purchase-add-row">
              <span className="field-hint">
                {selectedProduct ? `El costo por ${selectedProduct.unidad} se usará para calcular el total y el costo promedio.` : 'Selecciona un producto para continuar.'}
              </span>
              <button type="button" className="secondary-button" onClick={addItem}
                disabled={!selectedProduct || !quantity || unitCost === '' || selectedProductAlreadyAdded}>
                Agregar producto
              </button>
            </div>

            {items.length ? (
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Producto</th><th>Cantidad</th><th>Costo unitario</th><th>Subtotal</th><th><span className="sr-only">Acciones</span></th></tr></thead>
                  <tbody>
                    {items.map((item) => (
                      <tr key={item.product}>
                        <td>{item.nombre}</td>
                        <td>{item.cantidad}</td>
                        <td>{money(item.costo_unitario)}</td>
                        <td>{money(item.cantidad * Number(item.costo_unitario))}</td>
                        <td><button type="button" className="text-button danger-button" onClick={() => setItems((current) => current.filter((line) => line.product !== item.product))}>Quitar</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <div className="empty-state compact-empty">Aún no agregas productos a esta compra.</div>}

            <div className="purchase-submit-row">
              <strong>Total estimado: {money(total)}</strong>
              <button type="submit" className="primary-button" disabled={createPurchase.isPending || !items.length}>
                {createPurchase.isPending ? 'Guardando…' : 'Registrar abastecimiento'}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="panel purchase-history-panel">
        <div className="panel-heading">
          <div>
            <h2>Historial de compras</h2>
            <div className="panel-subtitle">Las compras anuladas se conservan en el historial.</div>
          </div>
        </div>
        <div className="panel-content">
          {purchases.isPending ? <div className="dashboard-skeleton" aria-label="Cargando compras" /> : purchases.isError ? (
            <div className="load-error" role="alert">
              No se pudo cargar el historial.
              <button type="button" className="primary-button" onClick={() => purchases.refetch()}>Reintentar</button>
            </div>
          ) : rows.length ? (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Fecha</th><th>Proveedor</th><th>Productos</th><th>Total</th><th>Estado</th><th>Acción</th></tr></thead>
                  <tbody>
                    {rows.map((purchase) => (
                      <tr key={purchase.id}>
                        <td>{dateTime.format(new Date(purchase.fecha))}</td>
                        <td>{purchase.proveedor || 'Sin proveedor'}</td>
                        <td><div className="purchase-item-list">{purchase.items.map((item) => (
                          <span key={item.id}>{item.producto} · {item.cantidad} × {money(item.costo_unitario)}</span>
                        ))}</div></td>
                        <td className="table-total">{money(purchase.total)}</td>
                        <td><span className={`status-pill ${purchase.estado === 'ACTIVA' ? 'status-active' : 'status-void'}`}>
                          {purchase.estado === 'ACTIVA' ? 'Activa' : 'Anulada'}
                        </span></td>
                        <td>{purchase.estado === 'ACTIVA' ? (
                          <button type="button" className="text-button danger-button"
                            onClick={() => confirmVoid(purchase)}
                            disabled={voidPurchase.isPending && voidPurchase.variables === purchase.id}>
                            {voidPurchase.isPending && voidPurchase.variables === purchase.id ? 'Anulando…' : 'Anular'}
                          </button>
                        ) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination-row">
                <span>{purchases.data.count} compra(s)</span>
                <div>
                  <button type="button" className="secondary-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={!purchases.data.previous}>Anterior</button>
                  <span className="page-number">Página {page}</span>
                  <button type="button" className="secondary-button" onClick={() => setPage((current) => current + 1)} disabled={!purchases.data.next}>Siguiente</button>
                </div>
              </div>
            </>
          ) : <div className="empty-state">Todavía no hay compras registradas. Crea la primera para aumentar el stock.</div>}
        </div>
      </section>
    </AppLayout>
  );
}
