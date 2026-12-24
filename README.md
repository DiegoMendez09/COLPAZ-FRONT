# COLPAZ-FRONT

Portal y administración de la Institución Educativa Técnica Nuestra Señora de la Paz.

## Requisitos

- Node.js 22 o 24
- La API de COLPAZ-BACK en `http://localhost:5080`

## Ejecutar

```powershell
npm install
npm start
```

El portal queda en `http://localhost:4300`. El proxy envía `/api` hacia la API y la sesión se guarda en cookie HttpOnly.

## Compilar

```powershell
npm run build
```
