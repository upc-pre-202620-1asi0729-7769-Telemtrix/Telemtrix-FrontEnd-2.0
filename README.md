# Motus / Telemtrix — Frontend

Interfaz web de la plataforma de gestión de flotas **Motus / Telemtrix**.
Aplicación Angular 22 (standalone components + signals) con Angular Material 22 e i18n es/en (`@ngx-translate`).
Es un repositorio independiente: se comunica con el backend **solo por HTTP** (`motus-backend`).

## Requisitos

| Herramienta | Versión |
|---|---|
| Node.js | 22 o superior |
| npm | 10 o superior |
| Angular CLI | 22 (`npm install -g @angular/cli@22`) |
| Backend `motus-backend` | corriendo en **http://localhost:8080** (y MySQL 8 detrás) |

> El backend ya permite CORS para `http://localhost:4200`, así que el frontend funciona aunque no uses el proxy.

## Puesta en marcha

```bash
# 1. Dependencias
npm install

# 2. Servidor de desarrollo (con proxy)
ng serve --proxy-config proxy.conf.json
```

Abre **http://localhost:4200**. Sin sesión, la app te redirige a `/login`.

Equivalente: `npm start` (ya incluye `--proxy-config proxy.conf.json`).

### Antes de arrancar: backend

1. MySQL 8 arriba con la base `motus` creada (`CREATE DATABASE motus;`).
2. En `motus-backend`: `./mvnw clean spring-boot:run` (ver el README del backend).
3. Swagger del backend: http://localhost:8080/swagger-ui/index.html

### Configuración de la API

| Archivo | Uso | `apiUrl` |
|---|---|---|
| `src/environments/environment.development.ts` | `ng serve`, `ng build --configuration development` | `http://localhost:8080/api/v1` |
| `src/environments/environment.ts` | `ng build` (producción) | `https://api.motus.com/api/v1` (cámbialo por tu URL real) |

`angular.json` sustituye `environment.ts` por `environment.development.ts` en la configuración `development`.
`proxy.conf.json` reenvía `/api` a `http://localhost:8080`; solo se usa si apuntas `apiUrl` a una ruta relativa (`/api/v1`).

## Credenciales de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Conductor (`DRIVER`) | `conductor@motus.com` | `123456` |
| Jefe de flota (`FLEET_MANAGER`) | `jefe@motus.com` | `123456` |

## Qué puede hacer cada rol

| Pantalla | Conductor | Jefe de flota |
|---|---|---|
| Dashboard | ver | ver |
| Vehículos | ver | crear, editar, cambiar estado, eliminar |
| Telemetría (en vivo, registrar lecturas, simulador) | ver y registrar | ver y registrar |
| Incidencias | ver y reportar | ver y reportar |
| Inspecciones | ver y registrar | ver y registrar |
| Mantenimiento (tablero) | ver | ver, crear órdenes, avanzar estado |
| Usuarios | no (redirige a `/dashboard`) | ver y crear conductores o jefes de flota |

Tras el login: el jefe de flota va a `/dashboard`, el conductor a `/vehicles` (o a la URL que intentaba abrir, `returnUrl`).

## Estructura de carpetas

```
motus-frontend/
├── angular.json  package.json  tsconfig*.json  proxy.conf.json
└── src/
    ├── index.html  main.ts  styles.css
    ├── assets/i18n/            es.json · en.json
    ├── environments/           environment.ts · environment.development.ts
    └── app/
        ├── app.component.*     (solo <router-outlet />)
        ├── app.config.ts       (router, HttpClient + jwtInterceptor, animaciones, ngx-translate)
        ├── app.routes.ts       (rutas lazy; guards)
        ├── core/
        │   ├── models/         auth, common, incident, inspection, maintenance-order, telemetry, user, vehicle
        │   ├── services/       auth, vehicle, telemetry, incident, inspection, maintenance, user,
        │   │                   language, notification
        │   ├── guards/         auth.guard.ts · role.guard.ts
        │   ├── interceptors/   jwt.interceptor.ts (Bearer + Accept-Language + 401 → /login)
        │   └── utils/          api-error.ts · form-errors.ts
        ├── layout/main-layout/ sidenav + toolbar (idioma, usuario, logout) · sidenav-items.ts
        ├── shared/components/  status-chip · empty-state · loading-spinner · confirm-dialog
        └── features/
            ├── auth/login
            ├── dashboard
            ├── vehicles/       vehicle-list · vehicle-form
            ├── incidents/      incident-list · incident-form
            ├── inspections/    inspection-list · inspection-form (FormArray de ítems)
            ├── maintenance/    maintenance-board (kanban) · maintenance-form
            ├── telemetry/      telemetry-live (interval 5 s)
            └── users/          user-list · user-form (alta de conductor / jefe de flota)
```

Cada feature tiene su `*.routes.ts` y se carga de forma diferida (`loadChildren` / `loadComponent`).

## Cómo se relacionan los módulos

Los conductores **reportan**; el jefe de flota **soluciona**. Ninguna incidencia cambia de estado sola:

- **Conductor:** reporta una incidencia (queda **Sin atender**) y ve su estado en la lista de Incidencias, solo lectura. También registra inspecciones y lecturas de telemetría.
- **Jefe de flota → Incidencias:** cada incidencia activa tiene dos acciones. **Dar mantenimiento** abre la orden de mantenimiento con vehículo, tipo Correctivo y descripción precargados; al guardarla, la orden queda vinculada a la incidencia (que pasa a **En mantenimiento**). **Marcar como resuelta** la cierra (si el mantenimiento aún no está completado, pide confirmación).
- **Estados:** `OPEN` (Sin atender) → `IN_MAINTENANCE` (con orden vinculada) → `RESOLVED`. Los guarda el backend; el listado abre en **Activas** y las resueltas quedan en **Resueltas** / **Todas**.
- **Tablero de mantenimiento:** completar la orden NO resuelve la incidencia; la tarjeta indica "Por resolver: N incidencias" para que el jefe las cierre en Incidencias. Al avanzar una orden el backend actualiza el vehículo (IN_PROGRESS → en mantenimiento, COMPLETED → disponible).
- **Inspecciones:** son registros informativos. Una inspección con fallas permite "Dar mantenimiento" (jefe) pero no tiene estado propio.
- **Dashboard y Vehículos:** "Incidencias activas" cuenta las no resueltas (con el detalle de cuántas están sin atender); "Requieren atención" y el icono de advertencia señalan vehículos con incidencias **Sin atender**.
- **Página del vehículo** (clic en la placa): historial único con incidencias (con su estado), inspecciones y órdenes, y la última lectura de telemetría.

## Telemetría

- **Registrar lectura:** formulario (velocidad, combustible 0–100, temperatura 0–200, latitud, longitud) que hace `POST /api/v1/telemetry` para el vehículo elegido; la tabla se actualiza al instante.
- **Simulador:** botón que envía una lectura verosímil cada 5 s (como un dispositivo del vehículo); se detiene al cambiar de vehículo, al fallar o al salir de la pantalla.
- **Alertas:** la última lectura se compara con límites (motor > 105 °C, combustible < 15 %, velocidad > 100 km/h); cada alerta ofrece **Reportar incidencia** con vehículo, severidad y descripción ya completos.

## Sesión e idioma

- La sesión (usuario + JWT) se guarda en `localStorage` bajo `motus.auth`; el token se valida por expiración al arrancar.
- El idioma (`es` por defecto, `en`) se guarda bajo `motus.lang` y se envía al backend en `Accept-Language`,
  por lo que los mensajes de error del servidor también salen traducidos.
- Para agregar un texto nuevo: añade la clave en **ambos** `src/assets/i18n/es.json` y `en.json`.

## Comandos útiles

```bash
npm install                                   # instalar dependencias
ng serve --proxy-config proxy.conf.json       # desarrollo en http://localhost:4200
ng serve --port 4300                          # otro puerto (CORS del backend solo permite 4200)
ng build                                      # build de producción en dist/
ng build --configuration development          # build de desarrollo
ng generate component features/x/x            # generar un componente
```

## Problemas frecuentes

| Síntoma | Causa / solución |
|---|---|
| Pantalla de login pero "No se pudo conectar con el servidor" | El backend no está en `http://localhost:8080`. Levántalo y recarga. |
| Error de CORS en la consola | Abre la app exactamente en `http://localhost:4200` (no `127.0.0.1`, ni otro puerto). |
| Los textos aparecen como `menu.dashboard` | No se cargó `/assets/i18n/es.json`: revisa `assets` en `angular.json` y la carpeta `src/assets/i18n`. |
| Los iconos se ven como texto (`directions_car`) | No cargó la fuente Material Icons (sin internet): revisa el `<link>` en `src/index.html`. |
| Te devuelve a `/login` de repente | El token expiró o el backend respondió 401; vuelve a iniciar sesión. |

## Checklist de prueba

Ver [`CHECKLIST.md`](./CHECKLIST.md) para recorrer el flujo completo paso a paso.
