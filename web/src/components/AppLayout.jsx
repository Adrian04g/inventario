import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { NavLink, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAuthStore } from '../store/auth';

function initials(name = '') {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('') || 'U';
}

function Icon({ name }) {
  const paths = {
    home: <><path d="m3 10 9-7 9 7" /><path d="M5 9v12h14V9" /><path d="M9 21v-7h6v7" /></>,
    purchases: <><path d="M3 3h2l2.2 11.2a2 2 0 0 0 2 1.6h8.5a2 2 0 0 0 2-1.6L21 8H6" /><circle cx="10" cy="20" r="1" /><circle cx="18" cy="20" r="1" /></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="10" cy="7" r="4" /><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    products: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5" /><path d="m3 16 9 5 9-5" /></>,
  };
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}

export default function AppLayout({
  title,
  eyebrow,
  description,
  ownerOnly = false,
  children,
}) {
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
  const activeUser = user ?? profile.data;
  const pageTitle = typeof title === 'function' ? title(activeUser) : title;

  useEffect(() => {
    if (profile.data) setUser(profile.data);
  }, [profile.data, setUser]);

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
        <nav className="sidebar-nav" aria-label="Navegación principal">
          <NavLink className={({ isActive }) => `side-link${isActive ? ' active' : ''}`} to="/" end>
            <Icon name="home" /> Inicio
          </NavLink>
          <NavLink className={({ isActive }) => `side-link${isActive ? ' active' : ''}`} to="/purchases">
            <Icon name="purchases" /> Abastecimiento
          </NavLink>
          <NavLink className={({ isActive }) => `side-link${isActive ? ' active' : ''}`} to="/users">
            <Icon name="users" /> Usuarios
          </NavLink>
          <NavLink className={({ isActive }) => `side-link${isActive ? ' active' : ''}`} to="/products">
            <Icon name="products" /> Productos
          </NavLink>
        </nav>
        <div className="sidebar-business">
          <span>Negocio</span>
          <strong title={businessName}>{businessName}</strong>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <span className="breadcrumb">Panel / {pageTitle}</span>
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
              <span className="eyebrow">{eyebrow}</span>
              <h1>{pageTitle}</h1>
              <p>{typeof description === 'function' ? description(activeUser) : description}</p>
            </div>
          </div>

          {!activeUser && profile.isPending ? (
            <div className="dashboard-skeleton" aria-label="Cargando perfil" />
          ) : !activeUser && profile.isError ? (
            <div className="load-error" role="alert">
              No se pudo validar tu sesión. Revisa tu conexión e inténtalo de nuevo.
              <br />
              <button type="button" className="primary-button" onClick={() => profile.refetch()}>
                Reintentar
              </button>
            </div>
          ) : ownerOnly && activeUser?.rol !== 'OWNER' ? (
            <div className="load-error" role="alert">
              Esta sección está disponible solo para el propietario del negocio.
            </div>
          ) : children}
        </div>
      </main>
    </div>
  );
}
