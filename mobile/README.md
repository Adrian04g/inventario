# Aplicación móvil

La guía principal del proyecto incluye la configuración de Expo Go, la URL de API para teléfono/emulador, pruebas y modo offline:

- [README del proyecto: aplicación móvil](../README.md#4-aplicación-móvil)

## Comandos

```powershell
npm install
Copy-Item .env.example .env
npx expo start
```

Configura `EXPO_PUBLIC_API_URL` en `.env` con una dirección alcanzable desde el dispositivo. Para Expo Go en un teléfono físico, usa la IP local del computador y mantén ambos dispositivos en la misma red.

```powershell
npm test -- --runInBand
npx expo lint
```
