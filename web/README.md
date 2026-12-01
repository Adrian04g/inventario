# Panel web de inventario

Panel responsivo para consultar la valoración del inventario, productos por reponer, compras y movimientos recientes.
El resumen financiero está disponible únicamente para el propietario del negocio.

## Desarrollo local

1. En una terminal, desde la raíz del repositorio, inicia el backend:

   ```powershell
   cd backend
   .\.venv\Scripts\python.exe manage.py runserver
   ```

2. En otra terminal, desde la raíz, configura y arranca el panel:

   ```powershell
   cd web
   Copy-Item .env.example .env
   npm install
   npm run dev
   ```

3. Abre `http://localhost:5173` e inicia sesión con una cuenta de propietario.

La API debe permitir CORS desde el origen del panel. En el backend local ya está habilitado `http://localhost:5173`.

## Producción

Configura `VITE_API_URL` con la URL base de la API, incluyendo `/api`, antes de ejecutar `npm run build`.
