import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import AppLayout from '../../components/AppLayout';

const currency = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 2,
});

const units = [
  ['UND', 'Unidad'],
  ['CAJA', 'Caja'],
  ['PAQ', 'Paquete'],
  ['KG', 'Kilo'],
  ['LB', 'Libra'],
  ['L', 'Litro'],
];

const emptyProduct = {
  nombre: '',
  barcode: '',
  category: '',
  proveedor: '',
  unidad: 'UND',
  costo_promedio: '',
  precio_venta: '0.00',
  stock_minimo: '',
  foto_url: '',
};

function money(value) {
  return currency.format(Number(value) || 0);
}

function stockLabel(status) {
  return {
    AGOTADO: 'Agotado',
    BAJO: 'Bajo',
    OK: 'Disponible',
  }[status] ?? status;
}

export default function ProductsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [form, setForm] = useState(emptyProduct);
  const [editingProduct, setEditingProduct] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const products = useQuery({
    queryKey: ['product-list', page, search.trim()],
    queryFn: () => api.get('/products/', {
      params: { page, search: search.trim() || undefined },
    }).then((response) => response.data),
  });
  const categories = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get('/categories/').then((response) => response.data),
  });
  const suppliers = useQuery({
    queryKey: ['suppliers'],
    queryFn: () => api.get('/suppliers/').then((response) => response.data),
  });

  const saveProduct = useMutation({
    mutationFn: ({ id, payload }) => (
      id
        ? api.patch(`/products/${id}/`, payload).then((response) => response.data)
        : api.post('/products/', payload).then((response) => response.data)
    ),
    onSuccess: async (_, variables) => {
      setForm(emptyProduct);
      setEditingProduct(null);
      setPage(1);
      setError('');
      setNotice(variables.id ? 'Producto actualizado.' : 'Producto creado.');
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product-list'] }),
        queryClient.invalidateQueries({ queryKey: ['purchase-product-search'] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard-summary'] }),
      ]);
    },
    onError: (requestError) => {
      setNotice('');
      setError(errorMessage(requestError));
    },
  });

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  function startEditing(product) {
    setEditingProduct(product);
    setForm({
      nombre: product.nombre ?? '',
      barcode: product.barcode ?? '',
      category: product.category ?? '',
      proveedor: product.proveedor ?? '',
      unidad: product.unidad ?? 'UND',
      costo_promedio: product.costo_promedio ?? '0.00',
      precio_venta: product.precio_venta ?? '0.00',
      stock_minimo: String(product.stock_minimo ?? 0),
      foto_url: product.foto_url ?? '',
    });
    setError('');
    setNotice('');
  }

  function cancelEditing() {
    setEditingProduct(null);
    setForm(emptyProduct);
    setError('');
    setNotice('');
  }

  function submit(event) {
    event.preventDefault();
    setError('');
    setNotice('');

    const payload = {
      nombre: form.nombre.trim(),
      barcode: form.barcode.trim() || null,
      category: form.category || null,
      proveedor: form.proveedor || null,
      unidad: form.unidad,
      precio_venta: form.precio_venta,
      stock_minimo: form.stock_minimo === '' ? undefined : Number(form.stock_minimo),
      foto_url: form.foto_url.trim(),
    };
    if (!editingProduct && form.costo_promedio !== '') {
      payload.costo_promedio = form.costo_promedio;
    }

    saveProduct.mutate({ id: editingProduct?.id, payload });
  }

  const rows = products.data?.results ?? [];

  return (
    <AppLayout
      title="Productos"
      eyebrow="Catálogo"
      description="Crea productos, consulta sus existencias y edita los datos del catálogo."
      ownerOnly
    >
      {error ? <div className="load-error page-message" role="alert">{error}</div> : null}
      {notice ? <div className="form-notice page-message" role="status">{notice}</div> : null}

      <section className="panel product-form-panel">
        <div className="panel-heading">
          <div>
            <h2>{editingProduct ? 'Editar producto' : 'Crear producto'}</h2>
            <div className="panel-subtitle">El stock se actualiza con movimientos y el costo promedio con abastecimientos.</div>
          </div>
          {editingProduct ? <button type="button" className="secondary-button" onClick={cancelEditing}>Cancelar edición</button> : null}
        </div>
        <div className="panel-content">
          <form onSubmit={submit}>
            <div className="form-grid product-form-grid">
              <div className="field">
                <label htmlFor="product-name">Nombre</label>
                <input id="product-name" value={form.nombre} onChange={(event) => updateField('nombre', event.target.value)} required maxLength={150} />
              </div>
              <div className="field">
                <label htmlFor="product-barcode">Código de barras (opcional)</label>
                <input id="product-barcode" value={form.barcode} onChange={(event) => updateField('barcode', event.target.value)} maxLength={64} />
              </div>
              <div className="field">
                <label htmlFor="product-category">Categoría</label>
                <select id="product-category" value={form.category} onChange={(event) => updateField('category', event.target.value)}>
                  <option value="">Sin categoría</option>
                  {(categories.data ?? []).map((category) => <option key={category.id} value={category.id}>{category.nombre}</option>)}
                </select>
                {categories.isError ? <small className="field-hint error-text">No se pudieron cargar las categorías.</small> : null}
              </div>
              <div className="field">
                <label htmlFor="product-supplier">Proveedor preferido</label>
                <select id="product-supplier" value={form.proveedor} onChange={(event) => updateField('proveedor', event.target.value)}>
                  <option value="">Sin proveedor</option>
                  {(suppliers.data ?? []).map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.nombre}</option>)}
                </select>
                {suppliers.isError ? <small className="field-hint error-text">No se pudieron cargar los proveedores.</small> : null}
              </div>
              <div className="field">
                <label htmlFor="product-unit">Unidad</label>
                <select id="product-unit" value={form.unidad} onChange={(event) => updateField('unidad', event.target.value)}>
                  {units.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="product-price">Precio de venta</label>
                <input id="product-price" type="number" min="0" step="0.01" value={form.precio_venta} onChange={(event) => updateField('precio_venta', event.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="product-min-stock">Stock mínimo</label>
                <input id="product-min-stock" type="number" min="0" step="1" value={form.stock_minimo} onChange={(event) => updateField('stock_minimo', event.target.value)} required={Boolean(editingProduct)} placeholder="Usar el mínimo predeterminado del negocio" />
              </div>
              <div className="field">
                <label htmlFor="product-photo">URL de la foto (opcional)</label>
                <input id="product-photo" type="url" value={form.foto_url} onChange={(event) => updateField('foto_url', event.target.value)} placeholder="https://…" />
              </div>
              <div className="field">
                <label htmlFor="product-average-cost">{editingProduct ? 'Costo promedio actual' : 'Costo promedio inicial (opcional)'}</label>
                <input
                  id="product-average-cost"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.costo_promedio}
                  onChange={(event) => updateField('costo_promedio', event.target.value)}
                  disabled={Boolean(editingProduct)}
                  placeholder="0.00"
                />
                <small className="field-hint">
                  {editingProduct
                    ? 'Solo cambia al registrar una compra.'
                    : 'El costo del producto se actualizará al registrar abastecimientos.'}
                </small>
              </div>
              {editingProduct ? (
                <div className="field">
                  <label htmlFor="product-current-stock">Stock actual</label>
                  <input id="product-current-stock" value={`${editingProduct.stock_actual} ${units.find(([value]) => value === editingProduct.unidad)?.[1] ?? ''}`} disabled />
                  <small className="field-hint">El stock se modifica mediante abastecimientos, ventas o ajustes.</small>
                </div>
              ) : null}
            </div>
            <div className="form-submit-row">
              <span className="field-hint">Los campos marcados como opcionales pueden dejarse vacíos.</span>
              <button type="submit" className="primary-button" disabled={saveProduct.isPending || !form.nombre.trim()}>
                {saveProduct.isPending ? 'Guardando…' : editingProduct ? 'Guardar cambios' : 'Crear producto'}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="panel product-list-panel">
        <div className="panel-heading product-list-heading">
          <div>
            <h2>Productos del negocio</h2>
            <div className="panel-subtitle">{products.data ? `${products.data.count} producto(s)` : 'Consulta y edita los productos activos.'}</div>
          </div>
          <div className="product-search">
            <label className="sr-only" htmlFor="product-list-search">Buscar productos</label>
            <input id="product-list-search" value={search} onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }} placeholder="Buscar por nombre o código" />
          </div>
        </div>
        <div className="panel-content">
          {products.isPending ? <div className="dashboard-skeleton" aria-label="Cargando productos" /> : products.isError ? (
            <div className="load-error" role="alert">
              No se pudo cargar el catálogo.
              <button type="button" className="primary-button" onClick={() => products.refetch()}>Reintentar</button>
            </div>
          ) : rows.length ? (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Producto</th><th>Categoría</th><th>Proveedor</th><th>Stock</th>
                      <th>Costo promedio</th><th>Precio venta</th><th>Estado</th><th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((product) => (
                      <tr key={product.id}>
                        <td>
                          <div>{product.nombre}</div>
                          <div className="item-meta">{product.barcode || 'Sin código'} · {units.find(([value]) => value === product.unidad)?.[1] ?? product.unidad}</div>
                        </td>
                        <td>{categories.data?.find((category) => category.id === product.category)?.nombre ?? '—'}</td>
                        <td>{suppliers.data?.find((supplier) => supplier.id === product.proveedor)?.nombre ?? '—'}</td>
                        <td>{product.stock_actual} {product.unidad}</td>
                        <td>{product.costo_promedio == null ? '—' : money(product.costo_promedio)}</td>
                        <td>{money(product.precio_venta)}</td>
                        <td><span className={`status-pill ${product.estado_stock === 'OK' ? 'status-active' : product.estado_stock === 'BAJO' ? 'status-warning' : 'status-void'}`}>
                          {stockLabel(product.estado_stock)}
                        </span></td>
                        <td><button type="button" className="text-button" onClick={() => startEditing(product)}>Editar</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="pagination-row">
                <span>Mostrando {rows.length} de {products.data.count}</span>
                <div>
                  <button type="button" className="secondary-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={!products.data.previous}>Anterior</button>
                  <span className="page-number">Página {page}</span>
                  <button type="button" className="secondary-button" onClick={() => setPage((current) => current + 1)} disabled={!products.data.next}>Siguiente</button>
                </div>
              </div>
            </>
          ) : <div className="empty-state">No se encontraron productos.</div>}
        </div>
      </section>
    </AppLayout>
  );
}
