import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../../api/client';
import { errorMessage } from '../../api/errorMessage';
import AppLayout from '../../components/AppLayout';

export default function UsersPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const users = useQuery({
    queryKey: ['business-users', page],
    queryFn: () => api.get('/users/', { params: { page } }).then((response) => response.data),
  });

  const createUser = useMutation({
    mutationFn: (payload) => api.post('/users/', payload).then((response) => response.data),
    onSuccess: async () => {
      setName('');
      setEmail('');
      setPassword('');
      setPage(1);
      setError('');
      setNotice('Operador creado correctamente. Comparte sus credenciales de forma segura.');
      await queryClient.invalidateQueries({ queryKey: ['business-users'] });
    },
    onError: (requestError) => {
      setNotice('');
      setError(errorMessage(requestError));
    },
  });

  const updateUser = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/users/${id}/`, { is_active: isActive }).then((response) => response.data),
    onSuccess: async (_, variables) => {
      setError('');
      setNotice(variables.isActive ? 'Usuario activado.' : 'Usuario desactivado; ya no podrá iniciar sesión.');
      await queryClient.invalidateQueries({ queryKey: ['business-users'] });
    },
    onError: (requestError) => {
      setNotice('');
      setError(errorMessage(requestError));
    },
  });

  function submit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    createUser.mutate({
      first_name: name.trim(),
      email: email.trim(),
      password,
      rol: 'OPERATOR',
    });
  }

  function toggleUser(item) {
    const isActive = !item.is_active;
    if (!isActive && !window.confirm(`¿Desactivar a ${item.first_name || item.email}? Ya no podrá iniciar sesión.`)) return;
    setError('');
    setNotice('');
    updateUser.mutate({ id: item.id, isActive });
  }

  const rows = users.data?.results ?? [];

  return (
    <AppLayout
      title="Usuarios del negocio"
      eyebrow="Equipo"
      description="Crea cuentas de operador y administra quién puede acceder al negocio."
      ownerOnly
    >
      {error ? <div className="load-error page-message" role="alert">{error}</div> : null}
      {notice ? <div className="form-notice page-message" role="status">{notice}</div> : null}

      <section className="panel user-create-panel">
        <div className="panel-heading">
          <div>
            <h2>Crear operador</h2>
            <div className="panel-subtitle">La cuenta quedará asociada automáticamente a este negocio.</div>
          </div>
        </div>
        <div className="panel-content">
          <form onSubmit={submit}>
            <div className="form-grid">
              <div className="field">
                <label htmlFor="operator-name">Nombre</label>
                <input id="operator-name" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" required maxLength={150} />
              </div>
              <div className="field">
                <label htmlFor="operator-email">Correo electrónico</label>
                <input id="operator-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" required />
              </div>
              <div className="field">
                <label htmlFor="operator-password">Contraseña inicial</label>
                <input id="operator-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" required />
                <small className="field-hint">Debe cumplir las reglas de seguridad de contraseña del sistema.</small>
              </div>
            </div>
            <div className="form-submit-row">
              <span className="field-hint">Los operadores tienen acceso al negocio, pero no a las funciones exclusivas del propietario.</span>
              <button type="submit" className="primary-button" disabled={createUser.isPending || !name.trim() || !email.trim() || !password}>
                {createUser.isPending ? 'Creando…' : 'Crear operador'}
              </button>
            </div>
          </form>
        </div>
      </section>

      <section className="panel user-list-panel">
        <div className="panel-heading">
          <div>
            <h2>Usuarios</h2>
            <div className="panel-subtitle">Desactivar una cuenta bloquea su acceso sin borrar su historial.</div>
          </div>
        </div>
        <div className="panel-content">
          {users.isPending ? <div className="dashboard-skeleton" aria-label="Cargando usuarios" /> : users.isError ? (
            <div className="load-error" role="alert">
              No se pudo cargar la lista de usuarios.
              <button type="button" className="primary-button" onClick={() => users.refetch()}>Reintentar</button>
            </div>
          ) : rows.length ? (
            <>
              <div className="table-wrap">
                <table className="data-table">
                  <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Estado</th><th>Acción</th></tr></thead>
                  <tbody>
                    {rows.map((item) => {
                      const isOwner = item.rol === 'OWNER';
                      return (
                        <tr key={item.id}>
                          <td>{item.first_name || '—'}</td>
                          <td>{item.email}</td>
                          <td>{isOwner ? 'Propietario' : 'Operador'}</td>
                          <td><span className={`status-pill ${item.is_active ? 'status-active' : 'status-void'}`}>
                            {item.is_active ? 'Activo' : 'Inactivo'}
                          </span></td>
                          <td>{isOwner ? <span className="field-hint">Cuenta protegida</span> : (
                            <button type="button" className={`text-button ${item.is_active ? 'danger-button' : ''}`}
                              onClick={() => toggleUser(item)}
                              disabled={updateUser.isPending && updateUser.variables?.id === item.id}>
                              {updateUser.isPending && updateUser.variables?.id === item.id
                                ? 'Guardando…'
                                : item.is_active ? 'Desactivar' : 'Activar'}
                            </button>
                          )}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="pagination-row">
                <span>{users.data.count} usuario(s)</span>
                <div>
                  <button type="button" className="secondary-button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={!users.data.previous}>Anterior</button>
                  <span className="page-number">Página {page}</span>
                  <button type="button" className="secondary-button" onClick={() => setPage((current) => current + 1)} disabled={!users.data.next}>Siguiente</button>
                </div>
              </div>
            </>
          ) : <div className="empty-state">No hay usuarios registrados en este negocio.</div>}
        </div>
      </section>
    </AppLayout>
  );
}
