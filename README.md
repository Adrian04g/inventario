# Sistema de gestión de inventario

Aplicación multiplataforma para pequeños negocios: API con Django REST Framework, panel administrativo web con React y aplicación móvil con Expo. El inventario se actualiza mediante movimientos; la app móvil puede guardar ventas rápidas sin conexión y sincronizarlas al volver a conectarse.

## Contenido

- [Qué incluye](#qué-incluye)
- [Tecnologías](#tecnologías)
- [Requisitos](#requisitos)
- [Configuración local](#configuración-local)
  - [1. Base de datos](#1-base-de-datos)
  - [2. Backend](#2-backend)
  - [3. Panel web](#3-panel-web)
  - [4. Aplicación móvil](#4-aplicación-móvil)
- [Pruebas](#pruebas)
- [Solución de problemas](#solución-de-problemas)
- [API principal](#api-principal)
- [Estructura](#estructura)
- [Seguridad y despliegue](#seguridad-y-despliegue)

## Qué incluye

- Registro e inicio de sesión con JWT, roles de propietario y operador, y separación de datos por negocio.
- Administración de productos, favoritos, categorías y proveedores.
- Compras detalladas, movimientos de inventario, ajustes y opción de deshacer ventas rápidas recientes.
- Compra rápida móvil con catálogo local, outbox persistente SQLite y sincronización idempotente al recuperar la conexión.
- Panel web del propietario con valor estimado del inventario, alertas de stock, resumen y tendencia de compras y últimos movimientos.

El panel no reemplaza Django Admin y, por ahora, no incluye todas las secciones administrativas o reportes indicados como trabajo futuro en el plan.

## Tecnologías

| Parte | Tecnologías principales |
| --- | --- |
| Backend | Python, Django, Django REST Framework, SimpleJWT, PostgreSQL |
| Web | React, Vite, React Router, TanStack Query, Recharts |
| Móvil | React Native, Expo Router, TanStack Query, Zustand, SQLite, NetInfo |

## Requisitos

- Git.
- Python 3.12 o posterior, compatible con la versión de Django declarada en `backend/requirements.txt`.
- Node.js y npm.
- PostgreSQL en ejecución.
- Para ejecutar la aplicación móvil: Expo Go en el teléfono y el teléfono y el computador en la misma red Wi-Fi.

## Configuración local

Los pasos siguientes están escritos para PowerShell en Windows. Mantén una terminal abierta para el servidor de cada parte.

### 1. Base de datos

Crea en PostgreSQL una base de datos y un usuario para desarrollo. Los valores iniciales esperados son:

```text
Base de datos: inventario
Usuario:      inventario
Contraseña:   inventario
Host:         localhost
Puerto:       5432
```

Puedes usar otros valores y declararlos en `backend/.env`. No uses estas credenciales de ejemplo en producción.

### 2. Backend

Desde la raíz del repositorio:

```powershell
cd backend
py -3 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edita `backend/.env` y configura la base de datos. Para arrancar PostgreSQL localmente, puedes dejar los valores de ejemplo si coinciden con tu instalación.

Aplica migraciones y ejecuta el API:

```powershell
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver
```

La API estará disponible en `http://127.0.0.1:8000/api/`. Comprueba la configuración con:

```powershell
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe -m pytest
```

La aplicación registra propietarios en `POST /api/auth/register/`. Para probar el panel, registra un negocio desde el formulario de registro móvil o envía:

```json
{
  "negocio": "Tienda de prueba",
  "nombre": "Propietario",
  "email": "propietario@example.com",
  "password": "una-clave-de-desarrollo"
}
```

El registro devuelve los tokens y el usuario propietario.

### 3. Panel web

En una segunda terminal, desde la raíz:

```powershell
cd web
npm install
Copy-Item .env.example .env
npm run dev
```

Abre `http://localhost:5173` e inicia sesión con la cuenta propietaria creada en el paso anterior.

Comandos útiles:

```powershell
npm run lint
npm run build
npm run preview
```

`VITE_API_URL` debe ser la URL base del API e incluir `/api`; el valor local predeterminado está en `web/.env.example`.

### 4. Aplicación móvil

En otra terminal, desde la raíz:

```powershell
cd mobile
npm install
Copy-Item .env.example .env
```

Edita `mobile/.env` antes de iniciar Expo:

- **Expo Go en un teléfono físico:** usa la dirección IPv4 local del computador, por ejemplo `http://192.168.1.25:8000/api`. El teléfono y el computador deben estar en la misma red.
- **Emulador Android:** normalmente usa `http://10.0.2.2:8000/api`.
- **iOS Simulator:** normalmente puede usar `http://localhost:8000/api`.

En `backend/.env`, agrega la IP del teléfono/emulador a `ALLOWED_HOSTS` si corresponde. Luego inicia Django escuchando conexiones de la red:

```powershell
cd ..\backend
.\.venv\Scripts\python.exe manage.py runserver 0.0.0.0:8000
```

En una terminal aparte:

```powershell
cd mobile
npx expo start
```

Escanea el QR con Expo Go. Si el dispositivo no puede conectarse, revisa la IP y el firewall; no uses `localhost` como URL de API desde un teléfono físico. Cambios en `.env` requieren reiniciar Expo para que se carguen.

Comandos útiles:

```powershell
npm test -- --runInBand
npx expo lint
```

Para comprobar la exportación web o Android:

```powershell
npx expo export --platform web
npx expo export --platform android
```

### Probar una venta rápida sin conexión

1. Inicia sesión y abre Compra rápida mientras haya conexión; espera a que carguen los productos.
2. Activa modo avión y registra una venta. Debe guardarse en el dispositivo y actualizar el stock local.
3. Regresa a la app y reconecta el teléfono a la red. Las ventas pendientes deben sincronizarse y desaparecer del aviso.
4. Verifica en el inventario o backend que cada venta se haya registrado una sola vez.

No cierres ni recargues Expo Go durante la prueba offline; la recarga puede requerir conexión con Metro.

## Pruebas

Desde `backend/`:

```powershell
.\.venv\Scripts\python.exe -m pytest
```

Desde `web/`:

```powershell
npm run lint
npm run build
```

Desde `mobile/`:

```powershell
npm test -- --runInBand
npx expo lint
```

Las pruebas móviles pasan actualmente. `npx expo lint` todavía reporta errores existentes en pantallas y archivos de prueba; por eso, hoy no es una verificación limpia del proyecto.

## Solución de problemas

- **`NameError: config is not defined`:** asegúrate de ejecutar backend y pruebas con `backend/.venv/Scripts/python.exe` y de instalar `backend/requirements.txt`. `backend/config/settings.py` importa `config` y `Csv` desde `python-decouple`.
- **Errores en `test_auth.py`:** confirma que PostgreSQL esté activo, que `backend/.env` apunte a esa base y que ejecutes `.\.venv\Scripts\python.exe -m pytest apps\users\tests\test_auth.py -q` desde `backend/`. En el estado actual del proyecto, las 8 pruebas de ese archivo pasan.
- **El teléfono no conecta con Django:** comprueba que teléfono y computador compartan Wi-Fi, que `EXPO_PUBLIC_API_URL` apunte a la IP local del computador, que Django se ejecute en `0.0.0.0:8000`, que la IP esté en `ALLOWED_HOSTS` y que el firewall permita el puerto 8000.

## API principal

Todas las rutas usan el prefijo `/api/`. Las rutas protegidas requieren un token de acceso JWT, salvo registro e inicio de sesión.

| Método | Ruta | Uso |
| --- | --- | --- |
| `POST` | `/auth/register/` | Registrar negocio y propietario |
| `POST` | `/auth/login/` | Iniciar sesión y obtener JWT |
| `POST` | `/auth/refresh/` | Renovar JWT |
| `GET` | `/auth/me/` | Consultar usuario autenticado |
| `GET`, `POST` | `/products/` | Listar y crear productos |
| `POST` | `/products/{id}/favorite/` | Marcar producto favorito |
| `POST` | `/products/{id}/unfavorite/` | Quitar producto de favoritos |
| `GET`, `POST` | `/purchases/` | Listar y registrar compras |
| `POST` | `/purchases/{id}/void/` | Anular compra mediante movimientos reversos |
| `GET` | `/movements/` | Consultar movimientos |
| `POST` | `/movements/batch/` | Sincronizar ventas rápidas en lote |
| `GET` | `/dashboard/summary/` | Resumen del panel, solo para propietarios |

Los listados están delimitados al negocio del usuario autenticado. Consulta los serializers y ViewSets del backend para filtros y campos aceptados por cada recurso.

## Estructura

```text
backend/
  apps/
    inventory/    Productos, categorías y proveedores
    movements/    Compras y movimientos
    reports/      Resumen del dashboard
    users/        Autenticación, negocios y usuarios
  config/         Configuración y rutas de Django
mobile/
  src/
    api/          Cliente HTTP y endpoints
    app/          Rutas de Expo Router
    db/           SQLite, outbox y sincronización
    features/     Pantallas y flujos por funcionalidad
    store/        Sesión, carrito y estado offline
web/
  src/
    api/          Cliente HTTP
    features/     Inicio de sesión y dashboard
    store/        Sesión web
```

## Seguridad y despliegue

- Los archivos `.env` son locales y no deben subirse al repositorio. Usa los `.env.example` como plantillas.
- `SECRET_KEY`, contraseñas de base de datos, tokens y credenciales reales nunca deben incluirse en commits.
- Antes de desplegar: establece `DEBUG=False`, define un `SECRET_KEY` aleatorio y privado, configura `ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS`, HTTPS y credenciales seguras de PostgreSQL.
- Sirve el panel web por HTTPS y configura `VITE_API_URL` con la URL pública HTTPS del API.
- La URL de API móvil se incorpora al bundle de Expo. No pongas secretos en variables `EXPO_PUBLIC_*`.
- Revisa los requisitos de seguridad de Django y la configuración de Expo antes de publicar en producción.

## Documentación por aplicación

- [Panel web](web/README.md)
- [Aplicación móvil](mobile/README.md)
