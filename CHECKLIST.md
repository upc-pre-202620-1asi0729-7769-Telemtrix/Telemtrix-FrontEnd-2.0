# Checklist final — flujo completo Motus

Datos semilla: vehículos `ABC-123` (AVAILABLE), `XYZ-789` (IN_MAINTENANCE), `DEF-456` (AVAILABLE), `GHI-01222` (OUT_OF_SERVICE);
usuarios `conductor@motus.com` y `jefe@motus.com` (contraseña `123456`).

## 1. Levantar todo
- [ ] MySQL 8 arriba y base creada: `CREATE DATABASE motus;`
- [ ] Backend: en `motus-backend`, `./mvnw clean spring-boot:run` (si no existe `mvnw`: `mvn wrapper:wrapper` una vez). Debe quedar en http://localhost:8080
- [ ] Frontend: en `motus-frontend`, `npm install` y `ng serve --proxy-config proxy.conf.json`

## 2. Acceso
- [ ] Abrir http://localhost:4200 → redirige a `/login`.
- [ ] Credenciales incorrectas → snackbar rojo con el error; no entra.

## 3. Conductor (solo lectura + reportar + inspeccionar)
- [ ] Login `conductor@motus.com` / `123456` → aterriza en **Vehículos**; la barra muestra "Kevin López · Conductor".
- [ ] Menú lateral **sin** "Usuarios". Dashboard (menú) muestra los 6 contadores.
- [ ] Vehículos: **no** aparecen "Nuevo Vehículo", editar, cambiar estado ni eliminar.
- [ ] Mantenimiento: tablero visible, **sin** "Nueva Orden" ni botones de avanzar.
- [ ] Incidencias → "Reportar Incidencia": elegir vehículo, severidad y descripción → aparece en la lista (quedas como conductor).
- [ ] Inspecciones → "Nueva Inspección" (ver paso 7) también funciona.

## 4. Cambio de usuario
- [ ] Logout (icono arriba a la derecha) → `/login`.
- [ ] Login `jefe@motus.com` / `123456` → aterriza en **Dashboard**; barra "María Torres · Jefe de flota"; el menú incluye "Usuarios".

## 5. CRUD de vehículos (jefe)
- [ ] Crear: "Nuevo Vehículo" con placa `JKL-789`, Nissan, NV350, 2022, 5000 km → aparece en la lista.
- [ ] Placa inválida (`ABC123`) → error de formato; placa repetida → snackbar con el error 409 del backend.
- [ ] Editar: cambiar el odómetro a un valor mayor → guarda. Un valor menor al actual → el formulario lo rechaza.
- [ ] Cambiar estado: icono ⇄ en la fila → elegir "Fuera de servicio" → el chip cambia a rojo.
- [ ] Eliminar: icono de papelera → diálogo de confirmación → "Eliminar" → desaparece. "Cancelar" no hace nada.

- [ ] Usuarios → "Nuevo usuario": crear un **conductor** (nombre, correo, contraseña de 6+ caracteres, N.º de licencia) → aparece en la lista con chip de conductor.
- [ ] Crear un **jefe de flota** (pide Código de empleado en lugar de licencia). Cambiar el rol en el formulario cambia el campo obligatorio.
- [ ] Correo repetido → snackbar con el error 409 del backend. Contraseña de menos de 6 caracteres → error en el campo.
- [ ] Cerrar sesión e iniciar con el usuario recién creado: funciona.

## 6. Incidencia desde el conductor
- [ ] (Si no se hizo en el paso 3) con el conductor, reportar una incidencia HIGH sobre `XYZ-789`.
- [ ] Con el jefe, abrir Incidencias: aparece, con chip rojo (HIGH). El contador "Incidencias activas" del dashboard subió en 1.

## 7. Inspección con checklist
- [ ] Inspecciones → "Nueva Inspección" → vehículo `ABC-123`.
- [ ] Primer ítem: `Frenos` = OK. "Agregar ítem": `Luces` = OK. Agregar un tercero `Neumáticos` = FAIL y luego eliminarlo con su botón.
- [ ] Repetir el nombre `Frenos` en otro ítem → mensaje de nombres duplicados y no deja guardar.
- [ ] Guardar con Frenos OK y Luces OK + observaciones → en la lista el resultado es **OK** (verde).
- [ ] Otra inspección con un ítem FAIL → resultado **FAIL** (rojo).

## 8. Orden de mantenimiento PENDING → IN_PROGRESS → COMPLETED
- [ ] Mantenimiento → "Nueva Orden": vehículo `ABC-123`, tipo Preventivo, descripción, fecha (datepicker), costo → aparece en la columna **Pendiente**.
- [ ] Botón "Mover a En progreso" → pasa a la segunda columna. En **Vehículos**, `ABC-123` ahora está **En mantenimiento**.
- [ ] Botón "Mover a Completado" → pasa a la tercera columna (sin más botones).

## 9. Vehículo vuelve a AVAILABLE
- [ ] Vehículos → `ABC-123` está **Disponible** otra vez, automáticamente (sin tocar el vehículo).

## 10. Telemetría en vivo
- [ ] Telemetría → seleccionar un vehículo con lecturas (hay 2 de semilla); se ve "Actualizado HH:mm:ss" y el reloj avanza cada 5 s.
- [ ] En otra ventana, registrar una lectura nueva (`POST /api/v1/telemetry` desde Swagger o `motus.http`) → aparece en la tabla en ≤ 5 s sin recargar.
- [ ] Cambiar de vehículo → la tabla se reinicia con sus lecturas. Salir de la pantalla → en la pestaña Network del navegador ya no hay peticiones periódicas.

## 11. Idioma es/en
- [ ] Selector de idioma en la barra → "English": menú, tablas, formularios, chips y mensajes pasan a inglés.
- [ ] Recargar la página → se mantiene el idioma elegido. Volver a "Español".
- [ ] Un error del backend (p. ej. placa repetida) llega en el idioma activo.

## 12. Sin token → /login
- [ ] Logout, luego abrir directamente http://localhost:4200/vehicles → redirige a `/login`.
- [ ] Iniciar sesión → te devuelve a `/vehicles` (returnUrl).
- [ ] Con sesión iniciada, borrar `motus.auth` en Application → Local Storage y navegar → vuelve a `/login`.

## 13. Conductor sin acceso a /users
- [ ] Login como conductor y escribir http://localhost:4200/users en la barra → redirige a `/dashboard`.
- [ ] Idem `/vehicles/new` → redirige a `/dashboard`.
- [ ] (Backend) `GET /api/v1/users` con el token del conductor → 403.

## 14. Incidencias: el conductor reporta, el jefe soluciona
- [ ] Como **conductor**, reportar una incidencia ALTA sobre `ABC-123` → vuelve a Incidencias y aparece **Sin atender**. No tiene botones "Dar mantenimiento" ni "Marcar como resuelta".
- [ ] Esperar / refrescar: la incidencia sigue **Sin atender** (nada la resuelve sola, ni siquiera si el vehículo ya tiene mantenimientos completados).
- [ ] Como **jefe de flota**, Incidencias → en esa fila **Dar mantenimiento** → el formulario llega con `ABC-123`, tipo Correctivo y descripción; guardar → vuelve a Incidencias y la fila pasa a **En mantenimiento** con "Orden #N · Pendiente".
- [ ] Dashboard: "Incidencias activas" sigue contándola, pero "sin atender" baja en 1; el vehículo sale de "Requieren atención".
- [ ] Mantenimiento: la orden muestra "Atiende: 1 incidencia"; moverla a *En progreso* y luego a *Completado* → el vehículo vuelve a **Disponible**, pero la incidencia **NO** cambia: la tarjeta dice "Por resolver: 1 incidencia".
- [ ] Incidencias (jefe) → **Marcar como resuelta** → confirmar → pasa a **Resuelta**, sale de **Activas** y aparece en **Resueltas**.
- [ ] En otra incidencia sin mantenimiento, **Marcar como resuelta** pide confirmación advirtiendo que no hay mantenimiento completado.
- [ ] Reportar como **jefe** una incidencia MEDIA/ALTA → el diálogo ofrece "Dar mantenimiento"; si acepta, la orden creada queda vinculada.
- [ ] Inspecciones: lista informativa con filtro **Con fallas**; el jefe puede "Dar mantenimiento" desde una con fallas, sin estado propio.
- [ ] Página del vehículo: cada incidencia muestra su estado real y los eventos resueltos se ven más tenues.
- [ ] (Backend) `PATCH /api/v1/incidents/{id}/resolve` con el token del conductor → 403.

## 15. Telemetría con uso real
- [ ] Telemetría → elegir `ABC-123`, completar velocidad, combustible, temperatura, latitud y longitud → **Registrar** → la fila aparece arriba de la tabla al instante y los indicadores se actualizan.
- [ ] Registrar temperatura 120 → aparece la alerta "Motor sobrecalentado" con **Reportar incidencia**; el formulario de incidencia llega con vehículo, severidad ALTA y descripción.
- [ ] Registrar combustible 8 → alerta "Combustible bajo". Registrar velocidad 130 → alerta de exceso de velocidad.
- [ ] **Iniciar simulador** → llega una lectura nueva cada 5 s; **Detener simulador** la corta. Cambiar de vehículo o salir de la pantalla también lo detiene.
- [ ] Valores fuera de rango (combustible 150) → el formulario marca el error y no envía.
