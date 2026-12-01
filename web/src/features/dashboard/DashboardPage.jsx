import { lazy, Suspense, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAuthStore } from '../../store/auth';

const PurchaseTrendChart = lazy(() => import('./PurchaseTrendChart'));
const currency = new Intl.NumberFormat('es-CO', {
  style: 'currency',
  currency: 'COP',
  maximumFractionDigits: 2,
});
const dateTime = new Intl.DateTimeFormat('es-CO', {
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});
const timeOnly = new Intl.DateTimeFormat('es-CO', {
  hour: '2-digit',
  minute: '2-digit',
});

function money(value) {
  return currency.format(Number(value) || 0);
}

function movementLabel(type) {
  return {
    ENTRADA: 'Entrada',
    SALIDA: 'Venta',
    AJUSTE: 'Ajuste',
    REVERSO: 'Reverso',
  }[type] ?? type;
}

function Icon({ name }) {
  const paths = {
    inventory: <><path d="m3 7 9-4 9 4-9 4-9-4Z" /><path d="M3 7v10l9 4 9-4V7" /><path d="M12 11v10" /></>,
    alert: <><path d="M10.3 3.9 2.5 17.4A1.8 1.8 0 0 0 4 20h16a1.8 1.8 0 0 0 1.5-2.6L13.7 3.9a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></>,
    purchases: <><path d="M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 2-1.6L21 8H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v12h14V9" /><path d="M9 21v-7h6v7" /></>,
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

function MetricCard({ title, value, note, icon, tone }) {
  return (
    <article className="metric-card">
      <div className="metric-top">
        <span className="metric-label">{title}</span>
        <span className={`metric-icon ${tone ?? ''}`}><Icon name={icon} /></span>
      </div>
      <div className="metric-value">{value}</div>
      <div className="metric-note">{note}</div>
    </article>
  );
}

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'U';
}

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const clearSession = useAuthStore((state) => state.clearSession);
  const navigate = useNavigate();
  const profile = useQuery({
    queryKey: ['current-user'],
    queryFn: () => api.get('/auth/me/').then((response) => response.data),
    enabled: !user,
    staleTime: 5 * 60_000,
  });
  const currentUser = profile.data;
  const activeUser = user ?? currentUser;
  const dashboard = useQuery({
    queryKey: ['dashboard-summary'],
    queryFn: () => api.get('/dashboard/summary/').then((response) => response.data),
    enabled: activeUser?.rol === 'OWNER',
  });
  const data = dashboard.data;

  useEffect(() => {
    if (currentUser) setUser(currentUser);
  }, [currentUser, setUser]);

  async function handleSignOut() {
    const refresh = sessionStorage.getItem('inventory.refresh');
    let notice;
    try {
      if (refresh) await api.post('/auth/logout/', { refresh });
    } catch (error) {
      notice = error.response
        ? 'Se cerró la sesión en este navegador, pero no se pudo invalidar el token en el servidor.'
        : 'Se cerró la sesión en este navegador; no se pudo confirmar con el servidor.';
    } finally {
      clearSession();
    }
    navigate('/login', { replace: true, state: notice ? { notice } : undefined });
  }

  const firstName = activeUser?.first_name?.trim().split(/\s+/)[0] || 'bienvenido';
  const businessName = activeUser?.business?.nombre || 'Tu negocio';
  const roleLabel = activeUser?.rol === 'OWNER' ? 'Propietario' : 'Operador';

  return (
    <div className="dashboard-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">I</span>
          <span>Inventario</span>
        </div>
        <div className="sidebar-label">Menú</div>
        <Link className="side-link active" to="/" aria-current="page">
          <Icon name="home" /> Inicio
        </Link>
        <div className="sidebar-business">
          <span>Negocio</span>
          <strong title={businessName}>{businessName}</strong>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <span className="breadcrumb">Panel / Resumen</span>
          <div className="topbar-user">
            <div className="user-avatar" aria-hidden="true">{initials(activeUser?.first_name)}</div>
            <div>
              <div className="user-name">{activeUser?.first_name || 'Cargando perfil'}</div>
              <div className="user-role">{roleLabel}</div>
            </div>
            <button type="button" className="logout-button" onClick={handleSignOut}>
              Cerrar sesión
            </button>
          </div>
        </header>

        <div className="dashboard-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">Resumen del negocio</span>
              <h1>Hola, {firstName}</h1>
              <p>Esto es lo que está pasando hoy en {businessName}.</p>
            </div>
            <span className="updated-label">
              {dashboard.dataUpdatedAt ? `Actualizado ${timeOnly.format(dashboard.dataUpdatedAt)}` : ''}
            </span>
          </div>

          {!activeUser && profile.isPending ? (
            <div className="metrics-grid" aria-label="Cargando resumen">
              <div className="dashboard-skeleton" />
              <div className="dashboard-skeleton" />
              <div className="dashboard-skeleton" />
            </div>
          ) : !activeUser && profile.isError ? (
            <div className="load-error" role="alert">
              No se pudo validar tu sesión. Revisa tu conexión e inténtalo de nuevo.
              <br />
              <button type="button" className="primary-button" onClick={() => profile.refetch()}>
                Reintentar
              </button>
            </div>
          ) : activeUser?.rol !== 'OWNER' ? (
            <div className="load-error" role="alert">
              El resumen con información financiera está disponible solo para el propietario del negocio.
              <br />
              <button type="button" className="primary-button" onClick={handleSignOut}>
                Cerrar sesión
              </button>
            </div>
          ) : dashboard.isPending ? (
            <div className="metrics-grid" aria-label="Cargando resumen">
              <div className="dashboard-skeleton" />
              <div className="dashboard-skeleton" />
              <div className="dashboard-skeleton" />
            </div>
          ) : dashboard.isError ? (
            <div className="load-error" role="alert">
              No se pudo cargar el resumen. Revisa tu conexión e inténtalo de nuevo.
              <br />
              <button type="button" className="primary-button" onClick={() => dashboard.refetch()}>
                Reintentar
              </button>
            </div>
          ) : (
            <>
              <section className="metrics-grid" aria-label="Indicadores del negocio">
                <MetricCard
                  title="Valor del inventario"
                  value={money(data.inventory_value)}
                  note="Calculado con el costo promedio y las existencias"
                  icon="inventory"
                />
                <MetricCard
                  title="Productos por reponer"
                  value={data.low_stock_count}
                  note="En el mínimo o por debajo"
                  icon="alert"
                  tone="warning"
                />
                <MetricCard
                  title="Compras del mes"
                  value={money(data.monthly_purchases_total)}
                  note={`${data.monthly_purchases_count} compra${data.monthly_purchases_count === 1 ? '' : 's'} activa${data.monthly_purchases_count === 1 ? '' : 's'}`}
                  icon="purchases"
                  tone="green"
                />
              </section>

              <section className="dashboard-grid">
                <article className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Compras de los últimos 6 meses</h2>
                      <div className="panel-subtitle">Total de compras activas por mes</div>
                    </div>
                  </div>
                  <div className="panel-content">
                    <div className="chart-wrap">
                      <Suspense fallback={<div className="dashboard-skeleton" />}>
                        <PurchaseTrendChart data={data.purchase_trend} />
                      </Suspense>
                    </div>
                  </div>
                </article>

                <article className="panel">
                  <div className="panel-heading">
                    <div>
                      <h2>Se están acabando</h2>
                      <div className="panel-subtitle">{data.low_stock_count} producto(s) necesitan atención</div>
                    </div>
                  </div>
                  <div className="panel-content">
                    {data.low_stock_products.length ? (
                      <div className="stock-list">
                        {data.low_stock_products.map((product) => {
                          const outOfStock = product.stock_actual <= 0;
                          return (
                            <div className="stock-row" key={product.id}>
                              <div>
                                <div className="item-name">{product.nombre}</div>
                                <div className="item-meta">
                                  Mínimo: {product.stock_minimo} {product.unidad}
                                </div>
                              </div>
                              <div className="stock-level">
                                <strong className={outOfStock ? 'out' : ''}>
                                  {outOfStock ? 'Agotado' : `${product.stock_actual} ${product.unidad}`}
                                </strong>
                                <span>{outOfStock ? 'Reponer pronto' : 'Existencias'}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="empty-state">Todo bien: no hay productos por debajo del mínimo.</div>
                    )}
                  </div>
                </article>
              </section>

              <section className="panel">
                <div className="panel-heading">
                  <div>
                    <h2>Últimos movimientos</h2>
                    <div className="panel-subtitle">Actividad reciente del inventario</div>
                  </div>
                </div>
                <div className="panel-content">
                  {data.recent_movements.length ? (
                    <div className="movement-list">
                      {data.recent_movements.map((movement) => {
                        const outgoing = movement.cantidad < 0;
                        const quantity = Math.abs(movement.cantidad);
                        return (
                          <div className="movement-row" key={movement.id}>
                            <span className={`movement-mark ${outgoing ? 'out' : ''}`} aria-hidden="true">
                              {outgoing ? '−' : '+'}
                            </span>
                            <div>
                              <div className="item-name">{movement.producto || 'Producto'}</div>
                              <div className="item-meta">
                                {movementLabel(movement.tipo)} · {dateTime.format(new Date(movement.fecha))}
                              </div>
                            </div>
                            <div className={`movement-amount ${outgoing ? 'out' : ''}`}>
                              {outgoing ? '−' : '+'}{quantity}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="empty-state">Todavía no hay movimientos registrados.</div>
                  )}
                </div>
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
