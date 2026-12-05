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
- [Paso 9: pruebas, CI y publicación](#paso-9-pruebas-ci-y-publicación)
  - [1. Validar antes de publicar](#1-validar-antes-de-publicar)
  - [2. Activar CI en GitHub](#2-activar-ci-en-github)
  - [3. Publicar API y PostgreSQL en Render](#3-publicar-api-y-postgresql-en-render)
  - [4. Publicar el panel en Vercel](#4-publicar-el-panel-en-vercel)
  - [5. Generar e instalar el APK con EAS](#5-generar-e-instalar-el-apk-con-eas)
  - [6. Ensayar y grabar la presentación](#6-ensayar-y-grabar-la-presentación)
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

## Paso 9: pruebas, CI y publicación

Orden recomendado: **validar localmente → subir a GitHub y revisar CI → desplegar la API y su base de datos en Render → desplegar la web en Vercel → generar e instalar el APK de prueba con EAS → ensayar una demo de punta a punta**.

Las cuentas de GitHub, Render, Vercel y Expo/EAS, aceptar términos, elegir planes, registrar dominios y autorizar servicios son pasos que debes confirmar tú desde sus sitios. No guardes contraseñas, tokens, claves de firma ni archivos `.env` en este repositorio.

### 1. Validar antes de publicar

Desde la raíz, ejecuta cada bloque en su carpeta:

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py check
.\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
.\.venv\Scripts\python.exe -m pytest -q
```

```powershell
cd web
npm ci
npm run lint
npm run build
```

```powershell
cd mobile
npm ci
npm test -- --runInBand
```

No uses `npx expo lint` como condición de publicación todavía: el lint general móvil informa problemas existentes que no están corregidos en esta fase. Los tests móviles sí se ejecutan en CI. Antes de generar el APK, confirma en el teléfono que compra rápida, deshacer y sincronización tras reconectar funcionan.

### 2. Activar CI en GitHub

El workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) ejecuta tres trabajos paralelos cuando se hace push, se abre un pull request o se inicia manualmente:

1. **Backend:** inicia PostgreSQL 16, verifica Django, detecta migraciones sin guardar y ejecuta pytest.
2. **Web:** instala con `npm ci`, ejecuta Oxlint y genera el build de Vite.
3. **Móvil:** instala con `npm ci` y corre Jest.

Para activarlo:

1. Crea un repositorio remoto en GitHub, si aún no existe, y sube esta rama.
2. Abre la pestaña **Actions** del repositorio y confirma que los tres trabajos terminen en verde. CI no necesita los `.env` locales ni credenciales de producción; usa una base PostgreSQL aislada para tests.
3. En **Settings → Rules → Rulesets** (o las reglas de protección de rama), configura la rama principal para exigir que pasen los tres trabajos antes de fusionar cambios. Los nombres visibles son `Backend tests`, `Web lint and build` y `Mobile tests`.
4. Repite el ciclo en cada cambio: rama/PR → CI verde → merge.

El workflow valida y prueba; no publica por sí solo ni sube secretos. Vercel y Render pueden desplegar automáticamente al conectar el mismo repositorio con sus servicios.

### 3. Publicar API y PostgreSQL en Render

La aplicación Django está en `backend/`; Gunicorn ya está incluido en `backend/requirements.txt`. En Render crea primero PostgreSQL y después un Web Service:

1. Sube el código a GitHub y verifica que CI pase.
2. En Render, elige **New → PostgreSQL**. Pon la base de datos y el servicio web en la **misma región**. Guarda el nombre de la base, usuario, contraseña, host interno y puerto desde **Connect**; usa los datos internos para que el servicio de Render se conecte por su red privada.
3. En **New → Web Service**, conecta el repositorio y establece:

   | Campo | Valor |
   | --- | --- |
   | Root Directory | `backend` |
   | Runtime | Python 3 |
   | Build Command | `pip install -r requirements.txt && python manage.py collectstatic --noinput` |
   | Start Command (demo de una instancia) | `python manage.py migrate --noinput && gunicorn config.wsgi:application --bind 0.0.0.0:$PORT` |
   | Health Check Path | `/admin/login/` |

   Si tu plan ofrece **Pre-Deploy Command**, es preferible ejecutar ahí `python manage.py migrate --noinput` y dejar como Start Command solamente `gunicorn config.wsgi:application --bind 0.0.0.0:$PORT`. La migración dentro del arranque es para el despliegue sencillo de una sola instancia; para escalar, migra una sola vez antes de cambiar de versión.

4. En **Environment**, configura estas variables. Render genera `SECRET_KEY`; no copies una clave real al README ni al repositorio.

   | Variable | Valor |
   | --- | --- |
   | `SECRET_KEY` | Genera un valor secreto y aleatorio desde Render |
   | `DEBUG` | `False` |
   | `ALLOWED_HOSTS` | El hostname del servicio, p. ej. `inventario-api.onrender.com` (sin `https://`) |
   | `CORS_ALLOWED_ORIGINS` | `http://localhost:5173` por ahora; luego añade el origen de producción de Vercel |
   | `DB_NAME` | Nombre de la base de datos de Render |
   | `DB_USER` | Usuario de la base de datos de Render |
   | `DB_PASSWORD` | Contraseña de la base de datos de Render |
   | `DB_HOST` | Host **interno** de la base de datos |
   | `DB_PORT` | Puerto de la base (normalmente `5432`) |

   Se usan las variables `DB_*` que ya entiende Django en este proyecto; no pongas la URL completa de PostgreSQL en `DB_HOST`.
5. Despliega y abre los logs. Confirma que las migraciones terminan y Gunicorn escucha en `0.0.0.0:$PORT`.
6. Valida `https://<servicio>.onrender.com/admin/login/` (debe responder) y luego crea el propietario mediante `POST https://<servicio>.onrender.com/api/auth/register/`, usando un cliente HTTP y una contraseña nueva. No registres credenciales reales de clientes durante pruebas públicas.
7. Guarda la URL base de API: `https://<servicio>.onrender.com/api`. La necesitarás en Vercel y EAS.

**Costos y persistencia:** revisa los planes y límites vigentes antes de crear recursos. A la fecha de esta guía, la documentación de Render indica que sus bases PostgreSQL gratuitas expiran a los 30 días; no uses una base gratuita temporal para datos que debas conservar. Los servicios gratuitos también pueden suspenderse o arrancar lentamente tras inactividad.

### 4. Publicar el panel en Vercel

El frontend es una SPA de Vite en `web/`; [`web/vercel.json`](web/vercel.json) reescribe las rutas del cliente a `index.html` para que abrir `/` o `/login` directamente no devuelva 404.

1. En Vercel, elige **Add New → Project** e importa el mismo repositorio de GitHub.
2. Configura **Root Directory** como `web`. Selecciona Vite si Vercel no lo detecta.
3. Confirma **Build Command** `npm run build` y **Output Directory** `dist`.
4. Añade `VITE_API_URL` con la URL HTTPS de la API de Render, incluyendo `/api`, por ejemplo `https://inventario-api.onrender.com/api`. No pongas una barra extra al final.
5. Despliega. Al terminar, copia el dominio de producción de Vercel.
6. Vuelve a Render y cambia `CORS_ALLOWED_ORIGINS` para permitir exactamente ese origen, por ejemplo `https://inventario-demo.vercel.app` (sin `/`). Conserva `http://localhost:5173` si también necesitas desarrollo local. Guarda el cambio para que Render redespliegue.
7. Vuelve a Vercel y usa **Redeploy** para asegurar que la variable de entorno se incluya en el build. Prueba iniciar sesión como propietario, actualizar el dashboard y recargar una ruta directamente.

Vercel crea previews para ramas y pull requests conectados a Git. Las previews no quedan autorizadas automáticamente por CORS: si necesitas probar una, añade su origen exacto a la configuración del backend y luego restáuralo a los orígenes permitidos.

### 5. Generar e instalar el APK con EAS

El archivo [`mobile/eas.json`](mobile/eas.json) define `preview` como APK Android instalable internamente y `production` como build de tienda. Para el APK de presentación no necesitas publicarlo en Google Play.

1. En el teléfono de pruebas, desinstala cualquier build anterior si tiene un identificador de paquete diferente. Primero valida con Expo Go si no has probado aún el API remoto.
2. En PowerShell:

   ```powershell
   cd mobile
   npx eas-cli@latest login
   npx eas-cli@latest whoami
   npx eas-cli@latest build:configure --platform android
   ```

3. Al configurar el proyecto, inicia sesión con tu propia cuenta Expo, vincula o crea el proyecto EAS y define el identificador Android si el CLI lo solicita. Escoge un identificador de paquete único en formato dominio inverso (por ejemplo, `com.tuempresa.inventario`). Ese identificador es una decisión de publicación: no copies el ejemplo literalmente ni lo cambies después de distribuir a usuarios.
4. En Expo, abre el proyecto y entra a **Environment variables**. Crea `EXPO_PUBLIC_API_URL` para el ambiente `preview` con la URL HTTPS de Render completa hasta `/api`. Crea también la variable en `production` si luego harás un build para tiendas.
5. Construye el APK:

   ```powershell
   npx eas-cli@latest build --platform android --profile preview
   ```

6. Sigue el enlace de EAS hasta que el build termine. Descarga el APK en el teléfono e instálalo. Android puede pedir permiso para instalar aplicaciones desde esa fuente; confirma solo si descargaste el artefacto desde tu proyecto EAS.
7. Prueba el APK instalado **sin Metro ni Expo Go**: login, catálogo, venta conectada, modo avión, guardar una o más ventas, reconectar, verificar que no se dupliquen y probar el dashboard web con los mismos datos.
8. Archiva enlace y número de build. Para Google Play, usa el perfil `production`, que por defecto genera AAB; publicar requiere cuenta de desarrollador y una ronda separada de pruebas.

`EXPO_PUBLIC_API_URL` queda incorporada en el bundle y puede ser leída por cualquiera que inspeccione la aplicación. La URL del API no es un secreto; nunca pongas contraseñas, claves privadas o tokens de servidor en una variable `EXPO_PUBLIC_*`.

### 6. Ensayar y grabar la presentación

Ensaya una demo corta de aproximadamente cuatro minutos, con una cuenta de prueba y datos preparados:

1. **Contexto (20–30 s):** problema de inventario y solución para un pequeño negocio.
2. **Móvil (1 min):** muestra productos/favoritos y registra varias unidades con Compra rápida.
3. **Offline (1 min):** con el catálogo ya cargado, activa modo avión, registra una venta, muestra que queda pendiente y reconecta para observar su sincronización.
4. **Dashboard (45 s):** abre Vercel con el usuario propietario y muestra el stock y el movimiento actualizados.
5. **Cierre (20–30 s):** destaca separación por roles/negocio, idempotencia y siguientes pasos aún no implementados.

Antes del ensayo: prueba el APK y ambos sitios desde cero, confirma que no dependan del servidor de desarrollo, prepara datos que se vean bien, revisa que los deploys estén activos y lleva un video corto de respaldo. No enseñes secretos del panel de Render/EAS ni datos personales. Si Render duerme el servicio gratuito, despiértalo antes de iniciar la demo y espera a que el health check responda.

### Revisión final de Paso 9

- [ ] GitHub CI verde para backend, web y móvil.
- [ ] Reglas de rama configuradas para exigir checks.
- [ ] API Render conectada a PostgreSQL y con secretos solo en Environment.
- [ ] CORS solo permite los orígenes necesarios.
- [ ] Panel Vercel inicia sesión y funciona al recargar rutas.
- [ ] APK EAS instalado y probado sin Metro.
- [ ] Venta offline sincroniza una sola vez y se ve en el dashboard.
- [ ] Demo ensayada y video de respaldo disponible.

### Documentación oficial consultada

- [Render: desplegar Django](https://render.com/docs/deploy-django), [web services](https://render.com/docs/web-services), [PostgreSQL](https://render.com/docs/postgresql-creating-connecting) y [límites del plan gratuito](https://render.com/docs/free).
- [Vercel: Vite](https://vercel.com/docs/frameworks/frontend/vite), [despliegues desde Git](https://vercel.com/docs/git) y [configuración `vercel.json`](https://vercel.com/docs/project-configuration/vercel-json).
- [Expo: crear un build EAS](https://docs.expo.dev/build/setup/), [configurar `eas.json`](https://docs.expo.dev/build/eas-json/) y [generar APKs](https://docs.expo.dev/build-reference/apk/), [variables de entorno EAS](https://docs.expo.dev/eas/environment-variables/).
- [GitHub Actions: construir y probar Python](https://docs.github.com/en/actions/tutorials/build-and-test-code/python).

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
