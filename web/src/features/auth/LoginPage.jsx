import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../store/auth';

function loginError(error) {
  const data = error.response?.data;
  if (data?.detail) return data.detail;
  if (data?.non_field_errors?.[0]) return data.non_field_errors[0];
  if (!error.response) return 'No se pudo conectar con el servidor. Revisa que la API esté disponible.';
  return 'Correo o contraseña incorrectos.';
}

export default function LoginPage() {
  const accessToken = useAuthStore((state) => state.accessToken);
  const signIn = useAuthStore((state) => state.signIn);
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (accessToken) return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signIn(email, password);
      navigate('/', { replace: true });
    } catch (loginRequestError) {
      setError(loginError(loginRequestError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <aside className="login-aside">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">I</span>
          <span>Inventario</span>
        </div>
        <div className="login-copy">
          <span className="eyebrow">Todo en su lugar</span>
          <h1>Tu negocio, bajo control.</h1>
          <p>Revisa existencias, compras y movimientos desde un solo lugar.</p>
          <div className="login-decoration" aria-hidden="true">
            <span />
            <span />
            <span />
            <span />
            <span />
          </div>
        </div>
        <small>Control claro para el día a día de tu tienda.</small>
      </aside>

      <section className="login-main">
        <form className="login-card" onSubmit={handleSubmit}>
          <span className="eyebrow">Panel de administración</span>
          <h2>Bienvenido</h2>
          <p>Ingresa con la cuenta de tu negocio.</p>

          {location.state?.notice ? (
            <div className="form-notice" role="status">{location.state.notice}</div>
          ) : null}
          {error ? <div className="form-error" role="alert">{error}</div> : null}

          <div className="field">
            <label htmlFor="email">Correo electrónico</label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nombre@negocio.com"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Contraseña</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Tu contraseña"
              required
            />
          </div>

          <button className="primary-button" type="submit" disabled={submitting}>
            {submitting ? 'Ingresando…' : 'Ingresar al panel'}
          </button>
          <div className="login-footnote">Tus datos están protegidos por tu cuenta.</div>
        </form>
      </section>
    </main>
  );
}
