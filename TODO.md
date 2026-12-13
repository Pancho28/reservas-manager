# Backlog Operativo y Diagnóstico Activo (TODO.md)

## 🔍 Casos a Revisar
- [ ] **Desincronización Gateway (Par 1) vs. BD `reservas_manager_db` (Par 2) — Login con usuario administrador borrado entra como Comensal (`CUSTOMER`):**
  - **Síntoma:** Al iniciar sesión con el usuario y clave de un `RESTAURANT_ADMIN` antiguo cuyos registros locales se borraron al cambiar de base de datos, `api-gateway-auth` igualmente autentica las credenciales y deja pasar al usuario, pero la aplicación lo muestra con rol **Comensal (`CUSTOMER`)**.
  - **Puntos a auditar:** Revisar la limpieza de usuarios huérfanos en la BD del Gateway (`DELETE /auth/admin/users/:id`) y el comportamiento de `POST /api/v1/users/sync` / BFF de login cuando un usuario existe en el Gateway con `role: "user"` pero ya no existe en `users`/`restaurant_staff` de `reservas_manager_db`.

## 🎨 Mejoras Visuales y UX Pendientes (Por Rol)
- [ ] **Rol `WAITER` — Comandas por mesa en el Plano de Sala 2D *(Fases posteriores)*:**
  - [ ] Al seleccionar cada mesa en el plano 2D (`/hostess/sala`), mostrar el detalle de lo que ha pedido cada una (comandas / consumo activo).

## 📋 Checklist Pre-Producción y Demos (Railway)
- [ ] **Envío Real de Correos Transaccionales vía Resend (`MailService`):** Conectar [`apps/backend/src/modules/mail/mail.service.ts`](apps/backend/src/modules/mail/mail.service.ts) (`sendReservationConfirmation` y `sendReviewInvitation`) a la API HTTPS de Resend (`POST https://api.resend.com/emails`) usando `RESEND_API_KEY` y `MAIL_FROM` (manteniendo fallback a log en local/test).
- [ ] **Consumidor de Cola 24h (`review-dispatch:delayed`):** Añadir worker/scheduler en [`review-queue.module.ts`](apps/backend/src/jobs/review-queue.module.ts) que lea periódicamente los jobs vencidos en Redis e invoque `ReviewDelayedWorker.process(job)` automáticamente en producción.
- [ ] **Limpieza de Datos Demo Pre-Lanzamiento (`debug/clean_prod_demo.ts`):** Antes de abrir a clientes reales, ejecutar `clean_prod_demo.ts` para borrar los 11 usuarios demo del Gateway (Par 1) y el `TRUNCATE` en `reservas_manager_db` (Par 2).

## 📅 2026-12-13 — [COMPLETADO] Carga de Datos Sintéticos de Demo en Producción (Railway)
- [x] **Ejecución exitosa de [`debug/seed_prod_demo.ts`](debug/seed_prod_demo.ts) (`0` errores / `0` bloqueos `429`):** Creados en `https://reservas-frontend-production.up.railway.app` la ciudad `Caracas`, 2 restaurantes completos (*La Trattoria Bella Vista* y *Asador & Brasas El Hatillo*, con 14 turnos semanales, 2 zonas y 6 mesas 2D cada uno), 11 cuentas de usuario (2 `RESTAURANT_ADMIN`, 2 `HOSTESS`, 2 `WAITER`, 5 `CUSTOMER` incluyendo `panchobravo890@gmail.com`), 6 reservas (`3` con check-in `ATTENDED` encolando `reviewJobScheduled: true` en Redis + `2` reseñas verificadas) y manifiesto persistido en [`debug/prod_demo_manifest.json`](debug/prod_demo_manifest.json).

## 📅 2026-12-06 — [COMPLETADO] `HealthService` unificado a `REDIS_URL` y Guía `paso_prod.md`
- [x] **Soporte directo de `REDIS_URL` en HealthCheck:** Creado [`health.service.spec.ts`](apps/backend/src/modules/health/health.service.spec.ts) y actualizado [`health.service.ts`](apps/backend/src/modules/health/health.service.ts) (`createRedisClient` priorizando `REDIS_URL` con fallback a `REDIS_HOST`/`REDIS_PORT`, más `clearTimeout` limpio en `checkPostgres`; `24/24` suites, `142/142` tests + `tsc --noEmit` sin errores).
- [x] **Guía [`paso_prod.md`](paso_prod.md):** Simplificada la configuración de Redis en Railway a una única variable `REDIS_URL` y ordenado el rol `reservas_app` antes del primer deploy del backend.

## 📅 2026-12-05 — [COMPLETADO] Ajustes Pre-Despliegue Railway (Fase 0: IPv6 Dual-Stack y Puerto Dinámico)
- [x] **Escucha dual-stack (`::`) en Backend:** Actualizado [`apps/backend/src/main.ts`](apps/backend/src/main.ts) (`const host = process.env.HOST || '::'; await app.listen(port, host);`) para garantizar conectividad por red privada IPv6 (`*.railway.internal`) desde `api-gateway-auth`.
- [x] **Puerto dinámico en Frontend:** Actualizado script `start` en [`apps/frontend/package.json`](apps/frontend/package.json) a `"next start -H 0.0.0.0"` para tomar automáticamente la variable `PORT` inyectada por Railway (`3000` por defecto en local).
- [x] **Verificación:** `@reservas/backend` (`23/23` suites, `140/140` tests + `tsc --noEmit` sin errores) y `@reservas/frontend` (`tsc --noEmit` sin errores).

## 📅 2026-12-02 — [COMPLETADO] Estandarización de Notificaciones (`notistack`) y Ayudas de Formato en Entradas de Texto
- [x] **Semántica unificada de `notistack` (`success` / `warning` / `error`):**
  - [x] Migrados a `notistack` (eliminando `<Alert>` de respuesta a acciones y duplicaciones) [`reservas/buscar/page.tsx`](apps/frontend/src/app/reservas/buscar/page.tsx) (aviso amarillo `warning` al exigir login antes de redirigir, `warning` en correo inválido/sin resultados, `success` al encontrar), [`AvailabilityChecker.tsx`](apps/frontend/src/components/marketplace/AvailabilityChecker.tsx), [`resenas/evaluar/[id]/page.tsx`](apps/frontend/src/app/resenas/evaluar/%5Bid%5D/page.tsx), [`reservas/gestionar/[token]/page.tsx`](apps/frontend/src/app/reservas/gestionar/%5Btoken%5D/page.tsx), [`admin/pacing/page.tsx`](apps/frontend/src/app/admin/pacing/page.tsx) (incluyendo aviso verde al copiar turnos), [`ShiftEditorDialog.tsx`](apps/frontend/src/components/pacing/ShiftEditorDialog.tsx), [`TableFormDialog.tsx`](apps/frontend/src/components/floor-plan/TableFormDialog.tsx) y [`ZoneFormDialog.tsx`](apps/frontend/src/components/floor-plan/ZoneFormDialog.tsx).
  - [x] Añadida notificación verde al cerrar sesión en [`AuthContext.tsx`](apps/frontend/src/context/AuthContext.tsx) y unificada desactivación exitosa a `variant: 'success'` en [`admin/usuarios/page.tsx`](apps/frontend/src/app/admin/usuarios/page.tsx).
- [x] **Ayudas en línea (`helperText`/`error`) y atributos de formato por campo:**
  - [x] Incorporado mapeo de errores por campo y restricciones de entrada (`type="email"`, `type="tel"`, `type="url"`, `inputMode`, `min`/`max`/`step`, `maxLength` y contadores) en buscador, reserva de invitado, reseñas, cancelación, pacing/turnos, modales de sala 2D, [`login/page.tsx`](apps/frontend/src/app/(auth)/login/page.tsx), [`registro/page.tsx`](apps/frontend/src/app/(auth)/registro/page.tsx), [`UserFormDialog.tsx`](apps/frontend/src/components/users/UserFormDialog.tsx), [`admin/mi-restaurante/page.tsx`](apps/frontend/src/app/admin/mi-restaurante/page.tsx), [`CityFormDialog.tsx`](apps/frontend/src/components/restaurants/CityFormDialog.tsx), [`RestaurantFormDialog.tsx`](apps/frontend/src/components/restaurants/RestaurantFormDialog.tsx) y [`DateField.tsx`](apps/frontend/src/components/common/DateField.tsx).
- [x] **Documentación de reglas y alineación de skills para futuros desarrollos:**
  - [x] Renombrados `apps/frontend/AGENT.md` ➔ [`apps/frontend/AGENTS.md`](apps/frontend/AGENTS.md) y `reservas-manager/.agent/` ➔ [`reservas-manager/.agents/`](.agents/skills/) (actualizando [`README.md`](README.md)) para habilitar su autodescubrimiento.
  - [x] Documentadas en [`apps/frontend/AGENTS.md`](apps/frontend/AGENTS.md) y [`tdd-frontend-slice/SKILL.md`](.agents/skills/tdd-frontend-slice/SKILL.md): notificaciones `notistack` (`success` / `warning` / `error`, cero `<Alert>` en acciones), ayudas y formatos por campo, fechas `dd/mm/yyyy` transversales (entradas + vistas), confirmación en acciones destructivas + `Tooltip`, guardado por lote sin parpadeo (*zero-flicker*), jerarquía homogénea de botones y retorno directo en vistas inmersivas.
  - [x] Añadido aislamiento de alcance por repositorio en [`AGENTS.md`](AGENTS.md), corregidos los filtros `pnpm --filter @reservas/frontend` / `@reservas/backend` + `tsc --noEmit`, y eliminada la referencia obsoleta a `X-Staff-Role` en [`tdd-backend-slice/SKILL.md`](.agents/skills/tdd-backend-slice/SKILL.md) y [`apps/backend/AGENTS.md`](apps/backend/AGENTS.md).
- [x] **Verificación final Frontend:** Actualizados tests de regresión en [`reservas/buscar/page.spec.tsx`](apps/frontend/src/app/reservas/buscar/page.spec.tsx), [`admin/pacing/page.spec.tsx`](apps/frontend/src/app/admin/pacing/page.spec.tsx) y [`restaurantes/[slug]/page.spec.tsx`](apps/frontend/src/app/restaurantes/%5Bslug%5D/page.spec.tsx) (`34/34` suites, `121/121` tests en verde, `tsc --noEmit` sin errores y auditoría estática Clean Code con `0` hallazgos).

## 📅 2026-12-02 — [COMPLETADO] Formato de Fechas `dd/mm/yyyy` y Buscador Temporal de Reservas por Email
- [x] **Bloque 1 — Estandarización de fechas `dd/mm/yyyy`:**
  - [x] Creados [`date-utils.ts`](apps/frontend/src/lib/date-utils.ts) (`formatIsoDateToDisplay`, `parseDisplayDateToIso`, `getTodayIsoDate`) + [`date-utils.spec.ts`](apps/frontend/src/lib/date-utils.spec.ts) y componente [`DateField.tsx`](apps/frontend/src/components/common/DateField.tsx) (campo editable `dd/mm/yyyy` + popover de calendario mensual en español manteniendo `YYYY-MM-DD` hacia el estado/API) + [`DateField.spec.tsx`](apps/frontend/src/components/common/DateField.spec.tsx).
  - [x] Reemplazados todos los `<input type="date">` y salidas `YYYY-MM-DD` visibles en [`AvailabilityChecker.tsx`](apps/frontend/src/components/marketplace/AvailabilityChecker.tsx), [`admin/reservas/page.tsx`](apps/frontend/src/app/admin/reservas/page.tsx), [`reservas/gestionar/[token]/page.tsx`](apps/frontend/src/app/reservas/gestionar/[token]/page.tsx), [`hostess/sala/page.tsx`](apps/frontend/src/app/hostess/sala/page.tsx) y [`VerifiedReviewsSection.tsx`](apps/frontend/src/components/reviews/VerifiedReviewsSection.tsx).
- [x] **Bloque 2 — Buscador temporal de reservas por email (`/reservas/buscar`):**
  - [x] Documentado `POST /api/v1/reservations/manage/lookup` en [`04-api-contracts.md`](specs/04-api-contracts.md) y añadidos `IGuestReservationLookupResponse` + `guestLookupSchema` en [`@reservas/shared`](packages/shared/src/validations/reservation.schema.ts).
  - [x] Implementado endpoint público `POST /api/v1/reservations/manage/lookup` en [`reservations.controller.ts`](apps/backend/src/modules/reservations/reservations.controller.ts) y `lookupGuestReservationsByEmail` en [`reservations.service.ts`](apps/backend/src/modules/reservations/reservations.service.ts) (si el email corresponde a una cuenta registrada devuelve `{ requiresLogin: true, reservations: [] }` sin exponer reservas; si es invitado devuelve solo reservas con `userId: null`).
  - [x] Creados proxy BFF [`api/reservations/manage/lookup/route.ts`](apps/frontend/src/app/api/reservations/manage/lookup/route.ts), tarjeta reutilizable [`ReservationListCard.tsx`](apps/frontend/src/components/reservations/ReservationListCard.tsx) (compartida con [`mis-reservas/page.tsx`](apps/frontend/src/app/mis-reservas/page.tsx)), vista [`reservas/buscar/page.tsx`](apps/frontend/src/app/reservas/buscar/page.tsx) (aviso y redirección automática a `/login?returnUrl=/mis-reservas` cuando `requiresLogin: true`, más cancelación por token para invitados) y enlaces de acceso en [`PublicNavbar.tsx`](apps/frontend/src/components/layout/PublicNavbar.tsx) y [`PublicFooter.tsx`](apps/frontend/src/components/layout/PublicFooter.tsx).
- [x] **Verificación integral:** `@reservas/shared` (`8/8` suites, `44/44` tests + `tsc`), `@reservas/backend` (`23/23` suites, `140/140` tests + `tsc --noEmit`), `@reservas/frontend` (`34/34` suites, `119/119` tests + `tsc --noEmit`) y auditoría Clean Code (`0` colores hex / `any`).

## 📅 2026-11-30 — [COMPLETADO] Refinamientos UX de Plano de Sala 2D (`/admin/sala` y `/hostess/sala`)
- [x] **Confirmación al eliminar zona y Tooltip explicativo:** Creado [`ConfirmDeleteZoneDialog.tsx`](apps/frontend/src/components/floor-plan/ConfirmDeleteZoneDialog.tsx) para evitar borrados por *miss-click* en zonas vacías y agregado `Tooltip` en zonas con mesas dentro de [`admin/sala/page.tsx`](apps/frontend/src/app/admin/sala/page.tsx).
- [x] **Botones de cabecera homogéneos:** Igualados `Crear Zona`, `Nueva Mesa` y `Abrir Panel Hostess` a `variant="outlined"` en [`admin/sala/page.tsx`](apps/frontend/src/app/admin/sala/page.tsx).
- [x] **Guardado por lote de posiciones tras Drag & Drop:** Añadido estado borrador `pendingPositions` y barra contextual (`Descartar cambios` / `Guardar posiciones`) en [`admin/sala/page.tsx`](apps/frontend/src/app/admin/sala/page.tsx) y [`FloorPlanCanvas2D.tsx`](apps/frontend/src/components/floor-plan/FloorPlanCanvas2D.tsx) para mover múltiples mesas sin disparar peticiones por cada arrastre.
- [x] **Sugerencia automática editable de identificador de mesa:** Agregado `suggestNextTableIdentifier` en [`floor-plan-geometry.ts`](apps/frontend/src/lib/floor-plan-geometry.ts) e integrado en [`TableFormDialog.tsx`](apps/frontend/src/components/floor-plan/TableFormDialog.tsx) (pre-rellenando por zona y evitando colisiones en el restaurante).
- [x] **Eliminación de parpadeo al guardar posiciones:** Añadidos `applyUpdatedTablesToLayout` y `useBatchUpdateTablePositions` en [`useFloorPlan.ts`](apps/frontend/src/hooks/useFloorPlan.ts) (+ [`useFloorPlan.spec.ts`](apps/frontend/src/hooks/useFloorPlan.spec.ts)) actualizando la caché de React Query en 0 ms antes de limpiar `pendingPositions` (`31/31` suites / `107/107` tests en verde, `tsc --noEmit` sin errores).
- [x] **Botón de regreso en `/hostess/sala`:** Añadido `Volver a Diseño de Sala` (`/admin/sala`) en [`hostess/sala/page.tsx`](apps/frontend/src/app/hostess/sala/page.tsx) visible únicamente para `RESTAURANT_ADMIN` / `SUPERADMIN`.

## 📅 2026-11-29 — [COMPLETADO] Mejoras Visuales y UX — Rol `RESTAURANT_ADMIN` (`/admin/sala` y `/admin/pacing`)
- [x] **Fase A — Plano de Sala 2D (`/admin/sala` + `FloorPlanCanvas2D`):**
  - [x] Creados [`floor-plan-geometry.ts`](apps/frontend/src/lib/floor-plan-geometry.ts) (`clampGridCoord`, `clientPointToGridCoords`, `computeDefaultTablePosition`) y [`floor-plan-geometry.spec.ts`](apps/frontend/src/lib/floor-plan-geometry.spec.ts).
  - [x] Creados modales reutilizables [`ZoneFormDialog.tsx`](apps/frontend/src/components/floor-plan/ZoneFormDialog.tsx) y [`TableFormDialog.tsx`](apps/frontend/src/components/floor-plan/TableFormDialog.tsx) para crear/editar zonas y mesas cerrando automáticamente al guardar (sin coordenadas manuales `X`/`Y`).
  - [x] Habilitado Drag & Drop nativo por Pointer Events en [`FloorPlanCanvas2D.tsx`](apps/frontend/src/components/floor-plan/FloorPlanCanvas2D.tsx) (`editable={true}` solo en admin) y refactorizado [`admin/sala/page.tsx`](apps/frontend/src/app/admin/sala/page.tsx) + [`page.spec.tsx`](apps/frontend/src/app/admin/sala/page.spec.tsx).
- [x] **Fase B — Turnos y Pacing (`/admin/pacing`) — Vista Visual Semanal:**
  - [x] Creados [`pacing-schedule.ts`](apps/frontend/src/lib/pacing-schedule.ts) (`groupShiftsByWeekDay`, `buildSuggestedShiftForDay`, `toggleDayClosedState`, `copyDayShiftsToTargetDays`) y [`pacing-schedule.spec.ts`](apps/frontend/src/lib/pacing-schedule.spec.ts).
  - [x] Creados [`ShiftEditorDialog.tsx`](apps/frontend/src/components/pacing/ShiftEditorDialog.tsx) y [`CopyDayShiftsDialog.tsx`](apps/frontend/src/components/pacing/CopyDayShiftsDialog.tsx), y rediseñado [`admin/pacing/page.tsx`](apps/frontend/src/app/admin/pacing/page.tsx) + [`page.spec.tsx`](apps/frontend/src/app/admin/pacing/page.spec.tsx) en grilla semanal (`Lunes` a `Domingo`) con switch rápido y clonación entre días.
- [x] **Verificación Global Frontend:** `30/30` suites / `100/100` tests en verde, `tsc --noEmit` sin errores y auditoría Clean Code (`0` colores hex / `any`).

## 📅 2026-11-27 — [COMPLETADO] Acceso Solo Lectura al Plano de Sala 2D — Rol `WAITER`
- [x] **Especificaciones SDD:** Actualizados [`02-rbac-and-security.md`](specs/02-rbac-and-security.md) y [`04-api-contracts.md`](specs/04-api-contracts.md) autorizando `WAITER` en solo lectura sobre `GET /api/v1/floor-management/layout`.
- [x] **Backend (`@reservas/backend`):** Añadido `LAYOUT_READ_STAFF_ROLES` en [`floor-management.controller.ts`](apps/backend/src/modules/floor-management/floor-management.controller.ts) habilitando `GET /layout` para `WAITER` y manteniendo `403 Forbidden` en cambio de estado, check-in y CRUD de zonas/mesas (verificado en [`floor-management.controller.spec.ts`](apps/backend/src/modules/floor-management/floor-management.controller.spec.ts); suite backend `23/23` suites / `137/137` tests + `tsc --noEmit` en verde).
- [x] **Frontend (`@reservas/frontend`):** Actualizados [`hostess/sala/page.tsx`](apps/frontend/src/app/hostess/sala/page.tsx) y [`useReservations.ts`](apps/frontend/src/hooks/useReservations.ts) para renderizar modo **Solo lectura** para `WAITER` (ocultando controles de estado y panel de check-in/reservas entrantes, mostrando estado/ocupación de cada mesa y aviso de comandas futuras; verificado en [`hostess/sala/page.spec.tsx`](apps/frontend/src/app/hostess/sala/page.spec.tsx); suite frontend `28/28` suites / `85/85` tests + `tsc --noEmit` en verde).

## 📅 2026-11-27 — [COMPLETADO] Mejoras Visuales y UX — Rol `CUSTOMER` / Público
- [x] **Navegación unificada sin menú lateral (`/`, `/mis-reservas`, `/restaurantes/[slug]`):** Creados [`PublicNavbar.tsx`](apps/frontend/src/components/layout/PublicNavbar.tsx), [`PublicFooter.tsx`](apps/frontend/src/components/layout/PublicFooter.tsx) y [`PublicPageShell.tsx`](apps/frontend/src/components/layout/PublicPageShell.tsx); retirado `DashboardLayout` de [`mis-reservas/page.tsx`](apps/frontend/src/app/mis-reservas/page.tsx) manteniendo logo **ReservasManager** hacia `/`, chip de usuario autenticado, navegación contextual, toggle de tema y `Salir`.
- [x] **Landing (`/`) orientada al comensal y Footer estándar:** Reemplazado el hero técnico y el roadmap de módulos en [`page.tsx`](apps/frontend/src/app/page.tsx) por copy comercial de reservas y pie de página general (`© 2026 ReservasManager`).
- [x] **Ficha `/restaurantes/[slug]` — Horario de atención agrupado:** Creado helper [`operating-hours-format.ts`](apps/frontend/src/lib/operating-hours-format.ts) (`groupOperatingHoursForDisplay`) para compactar días consecutivos con turnos equivalentes y destacar el bloque actual (`Hoy`).
- [x] **Ficha `/restaurantes/[slug]` — Ambientes y zonas interactivos:** Añadidas tarjetas seleccionables (`ZonePreferenceCard`) en [`restaurantes/[slug]/page.tsx`](apps/frontend/src/app/restaurantes/[slug]/page.tsx) que pre-pueblan la preferencia del ambiente en las notas de reserva *(la eventual vista 2D por zona queda para una iteración futura)*.
- [x] **Ficha `/restaurantes/[slug]` — `AvailabilityChecker` y selector numérico de personas:** Actualizado [`AvailabilityChecker.tsx`](apps/frontend/src/components/marketplace/AvailabilityChecker.tsx) con stepper numérico (`-` / `<input type="number">` / `+`), layout guiado en 2 pasos y tests completos en verde (`28/28` suites, `84/84` tests + `tsc --noEmit` sin errores).

## 📅 2026-11-25 — [COMPLETADO] Integración Par 2 Compartido (PostgreSQL + Redis — B.2, B.3 y Cutover Docker Raíz)
- [x] **Fase 1 (`B.2` — Pool PostgreSQL acotado en `PrismaService`):**
  - [x] Creado test unitario [`prisma.service.spec.ts`](apps/backend/src/prisma/prisma.service.spec.ts) y actualizado [`prisma.service.ts`](apps/backend/src/prisma/prisma.service.ts) con `buildDatabaseUrlWithPoolLimits` (`connection_limit` default `10`, `pool_timeout` default `15`).
- [x] **Fase 2 (`B.3` — Índice Redis explícito `0..15` en `ReviewQueueModule`):**
  - [x] Creado test unitario [`review-queue.module.spec.ts`](apps/backend/src/jobs/review-queue.module.spec.ts) y actualizado [`review-queue.module.ts`](apps/backend/src/jobs/review-queue.module.ts) con `resolveRedisDbIndex` (`0..15`, default `0`) y soporte de `REDIS_DB` / `REDIS_PASSWORD`.
- [x] **Fase 3 (Entorno y Documentación Par 2 — `23/23` suites / `136/136` tests + `tsc --noEmit` en verde):**
  - [x] Documentados `DATABASE_CONNECTION_LIMIT=10`, `DATABASE_POOL_TIMEOUT=15` y `DATABASE_URL` acotado en [`.env.example`](.env.example), `.env` y [`README.md`](README.md).
- [x] **Fase 4 (Cutover Docker Raíz + Migraciones):** Levantado [`saas/docker-compose.yml`](../docker-compose.yml) (`saas_shared_postgres` `:5433` + `saas_shared_redis` `:6380`), aplicadas migraciones (`prisma migrate deploy` + `pnpm db:seed`), verificada conectividad en vivo (`cities: 1`, `PING -> PONG`), retirado `reservas-manager/docker-compose.yml` y apuntados `package.json`/`README.md` a `../docker-compose.yml`.

## 📅 2026-11-19 — [COMPLETADO] Validación E2E Paso 3 vía API Gateway (`:3000 -> :8000 -> :4000`)
- [x] **Batería E2E BFF completa (`debug/run_e2e_bff_frontend_flows.ts`):** `Total pasos: 58 | PASS: 58 | FAIL: 0 | SKIP: 0` (flujos 1 a 9 completos atravesando `Next.js :3000 -> api-gateway-auth :8000 -> NestJS :4000`).
- [x] **Seguridad Zero-Trust verificada:** Petición directa sin cabecera `X-Internal-Api-Key` hacia `GET http://localhost:4000/api/v1/marketplace/cities` rechazada con `HTTP 401` por `InternalApiKeyGuard`.

## 📅 2026-11-16 — [COMPLETADO] Migración Total del BFF hacia API Gateway + `InternalApiKeyGuard` Global
- [x] **1. Backend (`apps/backend` — TDD):**
  - [x] Creado [`internal-api-key.guard.ts`](apps/backend/src/modules/auth/guards/internal-api-key.guard.ts) y registrado como `APP_GUARD` global en [`app.module.ts`](apps/backend/src/app.module.ts), exigiendo `X-Internal-Api-Key` en el 100% de rutas salvo `/health` (`/api/v1/health`).
  - [x] Añadida suite [`internal-api-key.guard.spec.ts`](apps/backend/src/modules/auth/guards/internal-api-key.guard.spec.ts) (`21/21` suites, `123/123` tests en verde y `tsc --noEmit` sin errores).
- [x] **2. Frontend BFF (`apps/frontend` — TDD):**
  - [x] Refactorizado [`context-headers.ts`](apps/frontend/src/lib/context-headers.ts) (`getGatewayBaseUrl`, `getGatewayClientId`, `getReservasGatewayUrl`, `X-Forwarded-For`, retiro de `X-Internal-Api-Key`, `X-User-Id` y `X-User-Role`).
  - [x] Migrados todos los Route Handlers de `apps/frontend/src/app/api/**` hacia `${GATEWAY_URL}/reservas/api/v1/...`, eliminando por completo llamadas directas a `API_URL` (`:4000`).
  - [x] Actualizados tests (`context-headers.spec.ts`, `login/route.spec.ts`, `duplicate-email-routes.spec.ts`): `25/25` suites (`78/78` tests) y `@reservas/shared` (`8/8` suites, `43/43` tests) en verde + `tsc --noEmit` limpio.

---

## 📅 2026-11-15 — [COMPLETADO] Suite E2E de Integración Frontend (BFF + Cookies + Middleware)
- [x] **1. Creación del Script `debug/run_e2e_bff_frontend_flows.ts`:**
  - [x] Implementar helpers `extractCookieHeader`, `browserHeaders`, `runHttpCheck` y `runRedirectCheck` apuntando a `http://localhost:3000`.
  - [x] Implementar los 9 flujos E2E (Middleware sin sesión, Login BFF con cookies, Gobierno SaaS, Local/Staff/Bloqueo, Pacing, Sala 2D, Marketplace/Reservas, Operación Hostess, Reseñas/Analítica y Redirecciones RBAC + Logout).
- [x] **2. Ejecución y Verificación en Vivo (`localhost:3000` + `localhost:4000` + `localhost:8000`):**
  - [x] Ejecutar `debug/run_e2e_bff_frontend_flows.ts` contra el Frontend y Backend activos y confirmar `0 FAIL`.

---

## 📅 2026-11-15 — [COMPLETADO] Corrección de 3 Fallos Detectados en Pruebas E2E
- [x] **Fase 1 — Backend TDD (`apps/backend`):**
  - [x] Agregar test unitario en `reviews.service.spec.ts` para el caso de borde IEEE-754 (`(4.67 + 5) / 2 -> 4.84`).
  - [x] Corregir `roundTwoDecimals` en `reviews.service.ts` usando `Math.round((value + Number.EPSILON) * 100) / 100`.
- [x] **Fase 2 — Script E2E y Validación en Vivo (`debug/run_e2e_backend_flows.ts`):**
  - [x] Alinear validación de `PUT /api/v1/restaurants/me/operating-hours` con `IOperatingHoursConfigResponse` (`d.operatingHours`).
  - [x] Alinear validación de `GET /api/v1/floor-management/layout` con `IFloorPlanLayoutResponse` (`d.zones[].tables`).
  - [x] Re-ejecutar `debug/run_e2e_backend_flows.ts` contra el backend activo y verificar `55/55 PASS`.

---

## 📅 2026-11-15 — [COMPLETADO] Módulo 6: Reseñas Multidimensionales, Worker BullMQ 24h y Analítica SaaS
- [x] **1. Contratos y Validaciones Compartidas (`@reservas/shared`):**
  - [x] Ampliar `review.interface.ts` (`ICreateReviewResponse`, `IRestaurantReviewPublicItem`, `IReviewDispatchJobPayload`, `ISaasAnalyticsSummary`).
  - [x] Crear `review.schema.ts` y `review.schema.spec.ts` (`createReviewSchema` con calificaciones enteras `1..5` para Comida, Ambiente y Servicio).
- [x] **2. Backend — Cola Diferida `review-dispatch` (24h), Módulo `reviews` y Analítica (`apps/backend`):**
  - [x] Ampliar `MailService` con `sendReviewInvitation` e implementar `ReviewDelayedWorker` (validando que la reserva siga en `ATTENDED` tras 24h).
  - [x] Conectar el encolado diferido (`delay: 86_400_000`) al hacer check-in (`FloorManagementService` y `ReservationsService`).
  - [x] Implementar `ReviewsService` y `ReviewsController` con tests unitarios y RBAC (`POST /api/v1/reviews` con recálculo transaccional de `avgRating`/`totalReviews`, `GET /api/v1/marketplace/restaurants/:slug/reviews` y `GET /api/v1/admin/analytics` exclusivo para `SUPERADMIN`).
- [x] **3. Frontend — Evaluación Post-Visita (`/resenas/evaluar/[id]`), Reseñas en Ficha y `/admin/metricas` (`apps/frontend`):**
  - [x] Crear Route Handlers BFF (`/api/reviews`, `/api/marketplace/restaurants/[slug]/reviews`, `/api/admin/analytics`) y hooks en `useReviews.ts`.
  - [x] Construir página `/resenas/evaluar/[id]` (con `page.spec.tsx`) e integrar listado de reseñas en `/restaurantes/[slug]`.
  - [x] Reemplazar placeholder en `/admin/metricas` por el Tablero de Métricas Globales & Auditoría SaaS para `SUPERADMIN` (con `page.spec.tsx`).

---

## 📅 2026-11-15 — [COMPLETADO] Módulo 5: Gestión Visual de Sala 2D, Zonificación y Panel Hostess PWA
- [x] **1. Contratos y Validaciones Compartidas (`@reservas/shared`):**
  - [x] Ampliar `table.interface.ts` (`ITableCurrentReservation`, `IFloorPlanTable`, `IFloorPlanZone`, `IFloorPlanLayoutResponse`, `ICheckInReservationPayload`, `ICheckInReservationResponse`).
  - [x] Crear `floor-plan.schema.ts` y `floor-plan.schema.spec.ts` (`createZoneSchema`, `updateZoneSchema`, `createTableSchema`, `updateTableSchema`, `updateTableStatusSchema`, `checkInReservationSchema`).
- [x] **2. Backend — Módulo `floor-management` (`apps/backend`):**
  - [x] Implementar `FloorManagementService` y tests unitarios (`getFloorLayout`, CRUD de zonas y mesas con validación de coordenadas e identificadores únicos, `updateTableStatus` y `checkInReservation` transaccional).
  - [x] Implementar `FloorManagementController` y tests RBAC (`GET /api/v1/floor-management/layout`, `PATCH /tables/:id/status`, `PATCH /reservations/:id/check-in` para `HOSTESS`/`RESTAURANT_ADMIN`, y CRUD de zonas/mesas exclusivo para `RESTAURANT_ADMIN`/`SUPERADMIN`).
- [x] **3. Frontend — Diseñador 2D (`/admin/sala`), Panel Hostess (`/hostess/sala`) y PWA (`apps/frontend`):**
  - [x] Configurar `public/manifest.json` (`landscape-primary`) y helper `table-status.ts` conectado a `brandTokens.tableStatus`.
  - [x] Crear Route Handlers BFF (`/api/floor-management/*`), hooks en `useFloorPlan.ts` y lienzo interactivo `FloorPlanCanvas2D.tsx`.
  - [x] Reemplazar placeholders en `/admin/sala` y `/hostess/sala` por las vistas operativas reales (con sus respectivos `page.spec.tsx`).
- [x] **Siguiente hito pendiente:** Iniciar planificación e implementación del **Módulo 6** (Reseñas Multidimensionales, Worker BullMQ diferido 24h y Panel `/admin/metricas`). *(Completado el 2026-11-15)*

---

## 📅 2026-11-15 — [COMPLETADO] Módulo 4: Motor de Reservas Dual y Autogestión
- [x] **1. Contratos y Validaciones Compartidas (`@reservas/shared`):**
  - [x] Ampliar `reservation.interface.ts` (`ICreateReservationResponse`, `IManageReservationDetail`, `IReservationGuestInput`).
  - [x] Actualizar `reservation.schema.ts` y crear `reservation.schema.spec.ts` (`createReservationSchema` dual, `cancelReservationSchema`, `updateReservationStatusSchema`, `restaurantReservationsQuerySchema`).
- [x] **2. Backend — Servicio `mail` y Módulo `reservations` (`apps/backend`):**
  - [x] Crear `MailModule` y `MailService` (`sendReservationConfirmation` con tests unitarios).
  - [x] Implementar `ReservationsService` y tests unitarios (`createReservation` transaccional para `CUSTOMER` y `Guest` validando cupo por ventana de 30m, `getReservationByManageToken`, `cancelReservationByToken` sin `DELETE`, `getCustomerReservations`, `getRestaurantReservations` y `updateReservationStatus`).
  - [x] Implementar `ReservationsController` y tests RBAC (`POST /api/v1/reservations`, `GET/PATCH /api/v1/reservations/manage/:token`, `GET /api/v1/reservations/my`, `GET /api/v1/reservations/restaurant` y `PATCH /api/v1/reservations/:id/status`).
- [x] **3. Frontend — Reserva en Vivo, Autogestión, Mis Reservas y Libro del Local (`apps/frontend`):**
  - [x] Crear Route Handlers BFF de reservas y hooks en `useReservations.ts`.
  - [x] Integrar confirmación de reserva (autenticado y `Guest`) en `AvailabilityChecker.tsx` dentro de `/restaurantes/[slug]`.
  - [x] Construir página pública de autogestión `/reservas/gestionar/[token]` (con `page.spec.tsx`).
  - [x] Reemplazar placeholders en `/mis-reservas` y `/admin/reservas` por las vistas operativas reales (con sus respectivos `page.spec.tsx`).
- [x] **Siguiente hito pendiente:** Iniciar planificación e implementación del **Módulo 5** (Gestión Visual de Sala 2D & PWA) / **Módulo 6** (Reseñas + Colas BullMQ). *(Completado el 2026-11-15)*

---

## 📅 2026-11-15 — [COMPLETADO] Módulo 3: Motor de Pacing y Turnos Operativos
- [x] **1. Contratos y Validaciones Compartidas (`@reservas/shared`):**
  - [x] Actualizar interfaces en `operating-hours.interface.ts` (`IAvailabilitySlot`, `IAvailabilityShift`, `IRestaurantAvailabilityResponse`, `IOperatingHoursConfigResponse`).
  - [x] Crear `pacing.schema.ts` y `pacing.schema.spec.ts` (`availabilityQuerySchema`, `operatingHourItemSchema`, `upsertOperatingHoursSchema` con validación de solapamiento de turnos).
- [x] **2. Backend — Motor de Pacing y Configuración de Horarios (`apps/backend`):**
  - [x] Implementar `PacingEngineService` y tests unitarios (`getRestaurantAvailability` por ventanas de 30m/60m descontando reservas activas, `getOperatingHoursConfig` y `replaceOperatingHoursConfig` transaccional).
  - [x] Implementar `PacingEngineController` y tests RBAC (`GET /api/v1/marketplace/restaurants/:slug/availability`, `GET/PUT /api/v1/restaurants/me/operating-hours`, `GET/PUT /api/v1/restaurants/:id/operating-hours`, rechazando con `403 Forbidden` a `HOSTESS`, `WAITER`, `CASHIER` y `CUSTOMER`).
- [x] **3. Frontend — Panel `/admin/pacing` y Selector Público de Disponibilidad (`apps/frontend`):**
  - [x] Crear Route Handlers BFF (`/api/marketplace/restaurants/[slug]/availability` y `/api/restaurants/me/operating-hours`) y hooks (`useRestaurantAvailability`, `useMyOperatingHours`, `useUpdateMyOperatingHours`).
  - [x] Construir vista `/admin/pacing` (con su `page.spec.tsx`) para `RESTAURANT_ADMIN` y proteger la ruta en `middleware.ts`.
  - [x] Construir componente `AvailabilityChecker` e integrarlo en `/restaurantes/[slug]` (con tests unitarios).
- [x] **Siguiente hito pendiente:** Iniciar planificación e implementación del **Módulo 4** (Motor de Reservas Dual, `manage_token` y Autogestión) / **Módulo 5** (Plano de Sala 2D) / **Módulo 6** (Reseñas + BullMQ). *(Completado el 2026-11-15)*

---

## 📅 Actualización 2026-11-15 — Cierre de Módulo 2 (Marketplace & Descubrimiento Público)
- [x] **Módulo 2 completado al 100% (Apartados 1, 2, 3 y 4):**
  - **2026-11-15 — Apartado 3 (`RESTAURANT_ADMIN`):** Contrato `updateOwnRestaurantSchema` (`@reservas/shared`), endpoints `GET/PATCH /api/v1/restaurants/me` protegidos por `ContextHeaderGuard` + `RestaurantTenantGuard`, BFF `/api/restaurants/me`, hooks `useMyRestaurant` / `useUpdateMyRestaurant`, vista `/admin/mi-restaurante` (vista previa de `bannerUrl`, descripción, dirección y `maxPaxPerSlot`) y enlace `"Mi Restaurante"` en `DashboardLayout`.
  - **2026-11-15 — Apartado 4 (`HOSTESS` / `WAITER` / `CASHIER`):** Tests RBAC (`403 Forbidden`) en Backend para ciudades, restaurantes y `/restaurants/me`, y blindaje de rutas en `middleware.ts` + ocultamiento de módulos administrativos en `DashboardLayout`.

---

## 🚀 Tareas a Desarrollar — Módulo 2: Marketplace & Descubrimiento Público (Por Rol) [COMPLETADO]

### ~~1. [COMPLETADO] Público (`Guest`) y Comensal (`CUSTOMER`) — Exploración y Ficha Pública~~
- [x] **[Shared]:** Definir interfaces y esquemas Zod en `@reservas/shared` para `ICityItem` (`restaurantCount`), query paginada `marketplaceRestaurantsQuerySchema` (`citySlug`, `search`, `page`, `limit`) e `IRestaurantPublicDetail` (ciudad, horarios `operatingHours`, zonas y métricas de reseñas).
- [x] **[Backend]:** Implementar `GET /api/v1/marketplace/cities` (ciudades activas con conteo de locales activos).
- [x] **[Backend]:** Ampliar `GET /api/v1/marketplace/restaurants` con filtros por `citySlug`, búsqueda `search` e información de paginación (`meta: { total, page, limit, totalPages }`).
- [x] **[Backend]:** Implementar `GET /api/v1/marketplace/restaurants/:slug` devolviendo el detalle público del restaurante activo (`404 Not Found` si no existe o está inactivo).
- [x] **[Frontend]:** Crear Route Handlers BFF (`/api/marketplace/cities`, `/api/marketplace/restaurants`, `/api/marketplace/restaurants/[slug]`) y hooks de React Query (`useMarketplaceCities`, `useMarketplaceRestaurants`, `useRestaurantDetail`).
- [x] **[Frontend]:** Conectar el Landing (`/`) con filtro interactivo por ciudad, barra de búsqueda por nombre/dirección y paginación real (`MarketplaceCatalog`).
- [x] **[Frontend]:** Construir la página pública `/restaurantes/[slug]` con banner, descripción, ubicación, horarios de atención por día/turno, calificación (`avgRating`, `totalReviews`) y zonas disponibles.

### ~~2. [COMPLETADO] `SUPERADMIN` — Gestión Global de Ciudades y Restaurantes~~
- [x] **[Shared]:** Crear esquemas Zod y tipos para alta/edición de ciudades (`createCitySchema`, `updateCitySchema`) y restaurantes (`createRestaurantSchema`, `updateRestaurantSchema`), incluyendo validación de `slug` y `maxPaxPerSlot` y código `SLUG_ALREADY_EXISTS`.
- [x] **[Backend]:** Implementar CRUD de ciudades protegido con `@Roles(SystemRoleEnum.SUPERADMIN)` (`GET /api/v1/cities`, `POST /api/v1/cities`, `PATCH /api/v1/cities/:id`, activación/desactivación y error `409` en `slug` duplicado).
- [x] **[Backend]:** Implementar CRUD administrativo de restaurantes para `SUPERADMIN` (`GET /api/v1/restaurants/admin`, `POST /api/v1/restaurants`, `PATCH /api/v1/restaurants/:id`, `PATCH /api/v1/restaurants/:id/status`).
- [x] **[Frontend]:** Construir vista `/admin/restaurantes` con pestañas (`Tabs`) para Restaurantes y Ciudades, tablas MUI v6, filtros, switch de estado activo/inactivo y modales de creación/edición (`CityFormDialog`, `RestaurantFormDialog`), conectando el acceso en `DashboardLayout` solo para `SUPERADMIN`.

### ~~3. [COMPLETADO - 2026-11-15] `RESTAURANT_ADMIN` — Gestión del Perfil de su Propio Local~~
- [x] **[Shared]:** Crear esquema Zod `updateOwnRestaurantSchema` (edición acotada de descripción gastronómica, dirección física, imagen de portada `bannerUrl` y capacidad `maxPaxPerSlot`).
- [x] **[Backend]:** Implementar `GET /api/v1/restaurants/me` y `PATCH /api/v1/restaurants/me` protegidos por `ContextHeaderGuard` + `RestaurantTenantGuard`, permitiendo consultar y actualizar únicamente el restaurante vinculado a su `X-Restaurant-Id` activo.
- [x] **[Frontend]:** Construir la vista `/admin/mi-restaurante` y enlace en `DashboardLayout` exclusivo para `RESTAURANT_ADMIN`, permitiendo gestionar la ficha pública de su local, ingresar/actualizar la foto de portada (`bannerUrl`) con vista previa visual, y configurar la capacidad máxima por turno (`maxPaxPerSlot`).

### ~~4. [COMPLETADO - 2026-11-15] Personal de Sala (`HOSTESS` / `WAITER` / `CASHIER`) — Blindaje RBAC de Solo Lectura~~
- [x] **[Backend]:** Cubrir con tests unitarios que `HOSTESS`, `WAITER` y `CASHIER` reciban `403 Forbidden` ante cualquier intento de creación, edición o cambio de estado en ciudades y restaurantes.
- [x] **[Frontend]:** Restringir en `middleware.ts` y ocultar en `DashboardLayout` los módulos `/admin/ciudades`, `/admin/restaurantes` y `/admin/mi-restaurante` para el personal de sala, manteniendo libre la consulta del Marketplace público.

---

## ✅ Módulo 1 Completado (Autenticación, Usuarios & Gateway Bridge)
- [x] **Verificación manual en navegador de ajustes implementados hoy:**
  - [x] **Pantallas de Autenticación (`/login` y `/registro`):**
    - [x] Probar que el logo/título *ReservasManager* lleva de regreso al Landing (`/`) al hacer clic en `/login` y `/registro`.
    - [x] Confirmar que ya no aparecen los bloques técnicos inferiores (*"Zero-Trust"* / *"Historial Consolidado"*).
    - [x] Probar el botón de cambio de tema (Sol ☀️ / Luna 🌙) sin parpadeo al navegar entre pantallas.
  - [x] **Landing Page (`/`):**
    - [x] Verificar que desapareció la tarjeta verde de depuración de sesión (*"Sesión Activa Protegida"*).
    - [x] Iniciar sesión con un comensal (`CUSTOMER`) o recepcionista (`HOSTESS`) y verificar que el botón *"Panel Administrativo"* está oculto.
    - [x] Iniciar sesión con Superadmin o Restaurant Admin y verificar que el botón *"Panel Administrativo"* sí está visible y navega a `/admin/usuarios`.
    - [x] Verificar que el rol en la barra superior se visualiza en español (*"Super Administrador"*, *"Comensal"*, etc.).
    - [x] Probar el botón de tema (Sol/Luna) en la barra de navegación del Landing.
  - [x] **Dashboard Administrativo (`/admin/usuarios`):**
    - [x] Verificar la etiqueta de rol en español en la barra superior derecha (`DashboardLayout`), sin duplicación en la esquina inferior izquierda.
    - [x] Probar el botón de tema (Sol/Luna) en el Dashboard y confirmar que al cerrar sesión se mantiene el tema claro seleccionado.
    - [x] Como Superadmin: desactivar a un comensal con el switch interactivo en la tabla y verificar la notificación amigable.
    - [x] Intentar iniciar sesión con la cuenta desactivada y comprobar el rechazo con HTTP 403 (*"Tu cuenta se encuentra inactiva. Contacta al administrador."*).
    - [x] Iniciar sesión como Administrador de Restaurante y comprobar que la Hostess creada aparece listada en su equipo de sala.
- [x] **Pruebas manuales de funcionalidad previa:**
  - [x] Login Superadmin en `http://localhost:3000/login` (verificado end-to-end contra Go Gateway y NestJS).
  - [x] Confirmar auto-exclusión del Superadmin actual en `/admin/usuarios` (verificado end-to-end, retorna lista limpia sin incluirse a sí mismo).
  - [x] Crear usuario `RESTAURANT_ADMIN` asignado al restaurante `f5e9d381-8b01-441f-a2e1-4c5b6a789012` (verificado).
  - [x] Iniciar sesión como `RESTAURANT_ADMIN` y verificar que solo puede crear `HOSTESS`, `WAITER` o `CASHIER` (verificado con creación exitosa de Hostess).
  - [x] Probar auto-registro público de comensal en `http://localhost:3000/registro` (verificado por el usuario).
  - [x] Verificar alertas `notistack` con colores correctos según la semántica de la acción (`success`, `warning`, `error`) y sin códigos de error técnicos (verificado).
- [x] **Mejora UX en `UserFormDialog`:** Reemplazado el input de texto manual de `restaurantId` (UUID) por un componente `Select` de MUI que lista los restaurantes disponibles con su nombre y dirección legible.

## 🐛 Bugs, Hallazgos y Ajustes UX Registrados (Pendientes de Implementación)

### 10. [RESUELTO] Módulo 2 — Gestión de Restaurantes (Superadmin `/admin/restaurantes`)
- [x] **Acción del botón de creación:** Resuelto el bloqueo silencioso de Zod permitiendo cadenas vacías en `bannerUrl` y `slug`, y auto-seleccionando la ciudad activa si carga tras abrir el diálogo.
- [x] **Generación automática del slug en tiempo real:** Creado helper `slugify` (con pruebas unitarias). Al escribir el nombre de restaurante o ciudad, el slug se genera en tiempo real en minúsculas y sin acentos, respetando ediciones manuales.
- [x] **Simplificación de etiqueta y elevación de label (MUI):** Renombrada la etiqueta a "URL" y sincronizado `InputLabelProps={{ shrink: Boolean(watchedSlug) }}` y `value` para evitar superposición visual en Material UI.

### 9. [RESUELTO] Error Específico de Correo Electrónico Duplicado (`EMAIL_ALREADY_EXISTS`)
- [x] **Estandarización de conflicto de email único en toda la plataforma:**
  - [x] Definido código único `ERROR_CODES.EMAIL_ALREADY_EXISTS` y mensaje compartido en `@reservas/shared` (`"Este correo electrónico ya se encuentra registrado. Por favor utiliza otro correo."`).
  - [x] Creada `EmailAlreadyExistsException` (`409 Conflict`) en NestJS, propagando `code` en `HttpExceptionFilter` (incluyendo colisiones únicas Prisma `P2002`) y detectando duplicidad en `GatewayClientService`, `AuthService.registerCustomer`, `UsersService.createStaff` y `UsersService.createAdminUser`.
  - [x] Propagado `code` y `status: 409` en Route Handlers (`/api/users`, `/api/users/staff`, `/api/auth/register`), `useUsers` y `AuthContext`, marcando el input `email` con error inline (`setError`) y notificación `notistack` en `UserFormDialog` (Superadmin y Restaurant Admin) y `RegistroPage` (Comensal).

### 8. [RESUELTO] Limpieza de Etiqueta de Rol Redundante y Chip "Auto-exclusión activa"
- [x] **Simplificación visual en Dashboard:**
  - [x] Eliminado el chip de rol en la esquina inferior izquierda de `DashboardLayout` para todos los usuarios, conservándolo únicamente en la barra superior derecha.
  - [x] Eliminado el chip *"Auto-exclusión activa"* y referencia técnica en la cabecera de `/admin/usuarios` (`UsuariosPage`) para el Superadmin.

### 5. [RESUELTO] Parpadeo (FOUC) en Modo Claro / Oscuro al Cambiar de Pantalla
- [x] **Estado global de tema desde SSR sin salto visual:**
  - [x] Al seleccionar el tema claro (`light`) y cambiar de pantalla o recargar, la vista se renderiza inicialmente en modo oscuro (`dark`) durante unos instantes antes de conmutar a claro.
  - [x] Persistir el modo global en cookie (`reservas_color_mode`) leída en el Server Component `RootLayout` (`layout.tsx`) e inyectada como `initialMode` en `Providers` / `ColorModeProvider`, garantizando que el SSR renderice directamente el tema activo desde el primer frame.
  - [x] Reemplazar enlaces internos `component="a"` por `Link` (`next/link`) para evitar recargas completas innecesarias entre vistas.

### 6. [RESUELTO] Directorio de Usuarios Vacío para el Rol `SUPERADMIN` (`/admin/usuarios`)
- [x] **Restaurar listado completo y manejo explícito de errores de consulta:**
  - [x] Al entrar con el rol de Superusuario en `/admin/usuarios`, la tabla no muestra ningún usuario registrado.
  - [x] Diagnosticar en `/debug/` la respuesta de `GET /api/v1/users` y el estado de la migración `users.is_active` en PostgreSQL / instancia activa de NestJS.
  - [x] Capturar y mostrar explícitamente los errores de consulta (`isError` / `error`) en `UsuariosPage` y `UserManagementTable` en lugar de silenciarlos mostrando una tabla vacía (`users = []`).

### 7. [RESUELTO] Degradación de Roles a "Comensal", Misma Vista para Todos y Mala Categorización de Errores
- [x] **Resolución estricta de roles (`STAFF` / `RESTAURANT_ADMIN` / `HOSTESS` / `WAITER` / `CASHIER`) y categorización de errores:**
  - [x] Al iniciar sesión con cualquier rol de personal (`RESTAURANT_ADMIN`, `HOSTESS`, `WAITER`) o comensal, todos aparecen etiquetados como **Comensal** y ven la misma pantalla.
  - [x] **Causa detectada:** En `POST /api/auth/login` (`login/route.ts`), cuando falla la comunicación o consulta a `POST /api/v1/users/sync` o `GET /api/v1/users/me` en NestJS, el error se silencia y se guarda un perfil fallback con `systemRole: 'CUSTOMER'` y `staffAssignments: []`. Además, `GET /api/auth/me` solo lee la cookie estática sin hidratar contra NestJS.
  - [x] Eliminar el fallback silencioso a `CUSTOMER`: categorizar adecuadamente los errores HTTP (`401` credenciales, `403` inactivo, `502/503` fallo de sincronización con backend revocando sesión en Gateway).
  - [x] Hidratar y validar el perfil real desde NestJS en `/api/auth/me`, asegurar vistas/accesos diferenciados según el rol real (`SUPERADMIN`, `RESTAURANT_ADMIN`, `HOSTESS`, `WAITER`, `CASHIER`, `CUSTOMER`) y retirar `X-Staff-Role` de `context-headers.ts` en cumplimiento de `apps/backend/AGENTS.md`.

### 1. Ajustes Visuales y UX en Pantallas de Autenticación (`/login` y `/registro`)
- [x] **Limpieza de bloques inferiores técnicos:**
  - [x] En `/login`: Retirar la sección inferior *"Seguridad Perimetral Zero-Trust"* y la referencia al API Gateway.
  - [x] En `/registro`: Retirar la sección inferior *"Historial Consolidado Automáticamente"* y su referencia al gateway.
- [x] **Navegación al Landing:**
  - [x] En `/login` y `/registro`: Hacer clickeable el logo y título **ReservasManager** (`Link` a `/`) para regresar a la página principal al tocarlo.

### 2. Ajustes en la Página Principal (Landing `/`)
- [x] **Eliminación de banner de depuración:**
  - [x] Retirar la tarjeta verde *"Sesión Activa Protegida (Gateway Bridge) / UUID / Token HttpOnly Válido"*.
- [x] **Control de Acceso RBAC al Botón "Panel Administrativo":**
  - [x] Mostrar el botón **únicamente** si el usuario tiene rol `SUPERADMIN` o `RESTAURANT_ADMIN`.
  - [x] Ocultarlo por completo para `HOSTESS` y comensales (`CUSTOMER`).
- [x] **Traducción y visualización de roles en Navbar:**
  - [x] Mostrar el rol en español según la asignación real en lugar de la etiqueta genérica en inglés (`STAFF`):
    - `RESTAURANT_ADMIN` ➔ **Administrador de Restaurante**
    - `HOSTESS` ➔ **Recepcionista**
    - `WAITER` ➔ **Camarero**
    - `CASHIER` ➔ **Cajero**
    - `CUSTOMER` ➔ **Comensal**
    - `SUPERADMIN` ➔ **Super Administrador**
  - [x] Aplicar la misma traducción consistente en el perfil/pie de `DashboardLayout`.

### 3. Directorio de Usuarios & Reglas de Negocio (Backend y Frontend)
- [x] **Desactivación de Comensales (`CUSTOMER`):**
  - [x] Permitir que el Administrador pueda desactivar a cualquier usuario (actualmente solo permite admin restaurante y hostess, no comensal).
  - [x] Habilitar el switch interactivo en `UserManagementTable` para todos los roles.
- [x] **Bloqueo efectivo de acceso para cuentas inactivas:**
  - [x] Si un usuario está desactivado (`isActive: false`), actualmente igual puede entrar a la aplicación.
  - [x] En `/api/auth/login`: Validar si la cuenta está inactiva; si lo está, revocar el token en Gateway/Redis y rechazar con HTTP 403 (*"Tu cuenta se encuentra inactiva. Contacta al administrador."*).
  - [x] Blindar `ContextHeaderGuard` en NestJS para rechazar peticiones si la cuenta está inactiva.
- [x] **Visibilidad de personal para el Administrador de Restaurante:**
  - [x] El Administrador de Restaurante no pudo visualizar a la Hostess en el listado a pesar de haberla registrado con ese mismo usuario.
  - [x] Corregir la consulta del directorio para que filtre y liste a todo el personal asignado a su `restaurantId`.

### 4. Modo Nocturno / Diurno Global (Interruptor de Tema Dinámico)
- [x] **Botón de Cambio de Tema en Todas las Pantallas:**
  - [x] Integrar un botón accesible (icono Sol / Luna) visible en todas las pantallas: Header/Navbar público, pantallas de autenticación (`/login`, `/registro`) y `DashboardLayout` administrativo.
  - [x] Permitir alternar de inmediato entre tema nocturno (`dark`) y diurno (`light`) con un solo clic.
  - [x] Implementar contexto reactivo (`ThemeContext` / `useColorMode`) que aplique el tema dinámico en `Providers.tsx` y persista la preferencia en `localStorage`.


## ✅ Incidencias Resueltas
### Error `POST /api/v1/auth/register` y `POST /api/v1/users/admin` rechazo Gateway `[E-11]`
- **Causa Raíz:**
  1. El API Gateway (Go) exige un mínimo estricto de **8 caracteres** para la contraseña del usuario. Los esquemas compartidos Zod y los DTOs de backend tenían configurado un mínimo de 6 caracteres (`.min(6)`), permitiendo enviar contraseñas cortas que el Gateway rechazaba con `HTTP 400: Parámetros de solicitud no válidos [E-11]`.
  2. En `GatewayClientService`, el error crudo del Gateway se encapsulaba en un `BadGatewayException` y se propagaba directamente hasta la interfaz de usuario en vez de emitir alertas amigables y registrar el detalle técnico en consola.
- **Resolución Aplicada (SDD + TDD):**
  1. Actualizada la longitud mínima a 8 caracteres en todos los esquemas de autenticación y creación de usuarios (`packages/shared/src/validations/auth.schema.ts`, `RegisterCustomerDto`, `CreateAdminUserDto`, `CreateStaffDto`), con pruebas unitarias en `auth.schema.spec.ts`.
  2. Sanitizados los errores en `GatewayClientService`: el detalle técnico se registra en el `Logger` del backend, mientras que al cliente se le retorna una excepción HTTP clara y amigable.
  3. En frontend (`UserFormDialog`, `RegistroPage`, Route Handlers de Next.js), los errores se informan exclusivamente al usuario final mediante notificaciones amigables de `notistack` (ej. *"No se pudo crear el cliente. Por favor verifique los datos ingresados e intente nuevamente"*), manteniendo los logs técnicos detallados exclusivamente en la consola de depuración.

### Error `GET /api/users 500` y `POST /api/v1/users/sync 500` (UUID Inconsistent column data)
- **Causa Raíz:**
  1. En `apps/frontend/src/app/api/auth/login/route.ts`, la resolución de `userId` evaluaba `jwtPayload.sub` (que en el Go Gateway contiene el email del usuario) antes que `jwtPayload.id` o `gatewayData.id`. Al propagarse el email como `X-User-Id`, Prisma y PostgreSQL fallaban al parsear como `UUID`.
  2. `ContextHeaderGuard` no validaba la expresión regular de UUID en `X-User-Id` y `X-Restaurant-Id`.
- **Resolución Aplicada (SDD + TDD):**
  1. Saneada la extracción y validación de UUID canónico en `login/route.ts` y Route Handlers.
  2. Blindado `ContextHeaderGuard` con regex UUID retornando `401 Unauthorized` descriptivo.

### Auditoría y Refactorización Controlada Clean Code (DRY, KISS, Early Returns, Theming)
- **Alcance:** Auditoría completa y refactorización bajo TDD en `packages/shared`, `apps/backend` y `apps/frontend`.
- **Resolución Aplicada:**
  1. **`packages/shared`:** Extraído `baseUserFields` en `auth.schema.ts`, eliminando 5 repeticiones de campos Zod.
  2. **`apps/backend`:** Refactorizados `GatewayClientService`, `HttpExceptionFilter`, `ContextHeaderGuard`, `RestaurantTenantGuard`, `AuthService` y `UsersService`. Se eliminaron bloques duplicados de compensación y filtrado Prisma, limitando todas las funciones a <= 35 líneas con *Guard Clauses* estrictas.
  3. **`apps/frontend`:** Centralizado `getContextHeaders` en `src/lib/context-headers.ts` para todos los Route Handlers (`users`, `staff`, `status`). Eliminados al 100% los colores hexadecimales hardcodeados en componentes MUI v6 (`UserManagementTable`, `UserFormDialog`, `DashboardLayout`, `page.tsx`, `login`, `registro`), reemplazándolos por tokens de tema semánticos.
  4. **Garantía TDD:** 100% de tests unitarios pasando en verde en los 3 workspaces (`9/9 shared`, `39/39 backend`, `9/9 frontend`).

### Nueva Identidad Visual "Bistró Botánico & Espresso" (MUI v6 Design Tokens)
- **Alcance:** Creación del sistema de diseño unificado en `apps/frontend/src/lib/theme/` y erradicación total de colores hardcodeados.
- **Resolución Aplicada:**
  1. **`tokens.ts`:** Creado `apps/frontend/src/lib/theme/tokens.ts` con la paleta de Verde Salvia (`#2D6A4F` / `#52B788`), Vino Burdeos (`#8C2D38` / `#C95B68`), Fondos Espresso/Alabastro (`#FAF7F2` / `#161211`), Textos Carbón/Crema y estados de mesas (`AVAILABLE: #10B981`, `RESERVED: #3B82F6`, `OCCUPIED: #F59E0B`, `CLEANING: #A855F7`).
  2. **`theme.ts`:** Conectado `brandTokens` en `createTheme` con soporte dual `light`/`dark`, tipografías Google Fonts `Outfit` (títulos) e `Inter` (cuerpo), y bordes consistentes de 12px.
  3. **RootLayout & CssBaseline:** Fuentes `Outfit` e `Inter` precargadas mediante `next/font/google` con `<CssBaseline />` para renderizado fluido.
  4. **Barrido de Colores Quemados:** Cero códigos hexadecimales o `rgba()` de la paleta antigua fuera de `tokens.ts`. 100% de tests de frontend en verde y `tsc --noEmit` sin errores.

### Erradicación de Alertas Estáticas y Estandarización de Notificaciones Dinámicas
- **Alcance:** Retiro de mensajes de error estáticos (`<Alert severity="error">`) colocados arriba de credenciales e inputs en los formularios, ocultación de códigos técnicos como `[E-08]` para el usuario final y tipificación dinámica de notificaciones en `notistack`.
- **Resolución Aplicada:**
  1. **Remoción de `<Alert>` en Formularios:** Eliminados todos los bloques `<Alert severity="error">` y estados locales de error en `apps/frontend/src/app/(auth)/login/page.tsx`, `apps/frontend/src/app/(auth)/registro/page.tsx` y `apps/frontend/src/components/users/UserFormDialog.tsx`.
  2. **Sanitización de Códigos Técnicos (`[E-08]` / `[E-XX]`):** En `apps/frontend/src/app/api/auth/login/route.ts` y páginas de autenticación, los detalles y códigos crudos del Gateway se confinan a `console.error` en logs de servidor/cliente, entregando al usuario mensajes amigables como *"Credenciales incorrectas. Por favor verifique su correo y contraseña."*.
  3. **Variantes Semánticas de Color (`notistack`):**
     - `variant: 'error'` (Rojo): Fallos de red, credenciales incorrectas y errores de creación.
     - `variant: 'success'` (Verde): Inicio de sesión exitoso, cuenta creada y usuario activado en `admin/usuarios/page.tsx`.
     - `variant: 'warning'` (Ámbar/Amarillo): Usuario desactivado en `admin/usuarios/page.tsx`.
  4. **Garantía TDD:** Monorepo 100% en verde (`9/9 shared`, `39/39 backend`, `9/9 frontend`) y `tsc --noEmit` sin errores.

### Revocación Inmediata de Sesión en Gateway & Redis al Cerrar Sesión
- **Alcance:** Evitar que el registro de sesión (`session:<email>`) quede huérfano en Redis durante 1 hora tras el logout en el frontend.
- **Resolución Aplicada:**
  1. **Propagación en Route Handler:** Actualizado `apps/frontend/src/app/api/auth/logout/route.ts` para extraer el `session_token` de la cookie antes de su eliminación y llamar de forma asíncrona al endpoint nativo del Gateway `POST ${GATEWAY_URL}/auth/logout` con `Authorization: Bearer ${sessionToken}` y `X-Client-Id: reservasmanager`.
  2. **Eliminación Atómica en Redis:** Verificado end-to-end contra el contenedor `gateway_auth_redis` que el Gateway purga de inmediato la clave `session:<email>` (eliminando el TTL remanente de hasta 3600s).
  3. **Resiliencia (Fail-Safe):** La limpieza de cookies en el navegador (`session_token` y `user_profile`) se ejecuta siempre de manera garantizada, protegiendo al usuario contra fallos o latencias del Gateway.
  4. **Garantía TDD & Calidad:** Pruebas unitarias de frontend 100% en verde (`9/9 passed`) y `tsc --noEmit` sin errores de compilación.

### Ajustes Visuales y UX en Pantallas de Autenticación (`/login` y `/registro`)
- **Alcance:** Retiro de menciones técnicas de infraestructura interna (Zero-Trust, API Gateway) y habilitación de navegación interactiva de retorno al Landing (`/`).
- **Resolución Aplicada:**
  1. **Limpieza de Footer Técnico:** Eliminados los divisores y leyendas técnicas inferiores en `apps/frontend/src/app/(auth)/login/page.tsx` y `apps/frontend/src/app/(auth)/registro/page.tsx`.
  2. **Navegación al Landing:** En ambas pantallas, el isotipo y el nombre de marca **ReservasManager** se envolvieron en enlaces `next/link` hacia `/` con transiciones visuales sutiles y accesibilidad de teclado.
  3. **Garantía TDD & Calidad:** `tsc --noEmit` sin errores de tipos y suite de tests de frontend 100% en verde (`9/9 passed`).

### Landing Page, RBAC y Estandarización de Roles en Español
- **Alcance:** Retiro de tarjeta verde de depuración de sesión, control RBAC sobre el botón "Panel Administrativo" y unificación de roles en español en Navbar y DashboardLayout.
- **Resolución Aplicada (TDD):**
  1. **Helper Puro:** Creado `apps/frontend/src/lib/role-utils.ts` con pruebas unitarias (`role-utils.spec.ts`, 3/3 passed) traduciendo roles (`SUPERADMIN`, `RESTAURANT_ADMIN`, `HOSTESS`, `WAITER`, `CASHIER`, `CUSTOMER`).
  2. **Landing (`/`):** Retirada la tarjeta de depuración y condicionado el botón administrativo para mostrarse únicamente a `SUPERADMIN` o `RESTAURANT_ADMIN`.
  3. **DashboardLayout:** Homologado el pie de usuario consumiendo `getRoleLabel`.

### Modo Nocturno / Diurno Global (Tema Dinámico con Persistencia)
- **Alcance:** Interruptor de tema (Sol ☀️ / Luna 🌙) visible en todas las pantallas con cambio inmediato y persistencia en `localStorage`.
- **Resolución Aplicada (TDD):**
  1. **Contexto Reactivo:** Implementado `apps/frontend/src/context/ColorModeContext.tsx` con pruebas unitarias (`ColorModeContext.spec.tsx`, 2/2 passed).
  2. **Providers Dinámicos:** Conectado `DynamicThemeProvider` en `Providers.tsx` consumiendo `buildTheme(mode)`.
  3. **Componente Reutilizable:** Creado `apps/frontend/src/components/common/ThemeToggle.tsx` e integrado en la barra de navegación del Landing, el encabezado de `DashboardLayout` y las pantallas de autenticación (`/login` y `/registro`).

### Directorio de Usuarios, Blindaje de Cuentas Inactivas y Aislamiento Multi-Tenant
- **Alcance:** Soporte para desactivación de comensales (`CUSTOMER`), denegación estricta de acceso para cuentas con `isActive: false` y visibilidad de personal para Administradores de Restaurante.
- **Resolución Aplicada (TDD):**
  1. **Modelo de Base de Datos:** Añadido `isActive Boolean @default(true) @map("is_active")` a `model User` en `prisma/schema.prisma` y generada migración SQL.
  2. **Servicio de Usuarios (`users.service.ts`):** `applyStatusUpdate` actualiza `prisma.user.update` para comensales y superadmin. `buildUsersWhereClause` busca personal por `callerRestaurantId || query.restaurantId` y rol solicitado.
  3. **Blindaje de Contexto (`context-header.guard.ts`):** Validación atómica en BD denegando la petición con `403 Forbidden` (*"Tu cuenta se encuentra inactiva. Contacta al administrador."*) si `user.isActive === false`.
  4. **Frontend (`login/route.ts` y `context-headers.ts`):** Si el backend retorna 403 o perfil inactivo, se revoca inmediatamente el token en el API Gateway (eliminando sesión en Redis) y se responde con `HTTP 403` sin emitir cookies de sesión. Inyectado `X-Staff-Role` en cabeceras de contexto.
  5. **Garantía Monorepo:** 100% de tests unitarios en verde en los 3 workspaces (`9/9 shared`, `40/40 backend`, `14/14 frontend` = 63 tests pasando) y `tsc --noEmit` sin errores.





### Sincronización Dual `is_active`, Tema SSR sin FOUC y Categorización Estricta de Errores/Roles
- **Causa Raíz:**
  1. La migración `20261101000000_add_user_is_active` no se había aplicado sobre el contenedor PostgreSQL activo (`The column users.is_active does not exist`), provocando fallos `HTTP 500` en `GET /api/v1/users` y `GET /api/v1/users/me`.
  2. `login/route.ts` silenciaba errores `5xx` de NestJS respondiendo `200 OK` con un perfil fallback `CUSTOMER` sin asignaciones, degradando todos los roles a *"Comensal"*, mientras `UsuariosPage` ocultaba los errores de consulta renderizando `users = []`.
  3. `ColorModeProvider` inicializaba siempre en `'dark'` en SSR antes de leer `localStorage`, causando parpadeo visual al cambiar de ruta.
- **Resolución Aplicada (SDD + TDD):**
  1. **Base de Datos y Sincronización Dual (`users` + `restaurant_staff`):** Ejecutado `prisma migrate deploy` y sincronizado `applyStatusUpdate` dentro de `prisma.$transaction` en `users.service.ts` para que activar/desactivar actualice atómicamente ambas tablas (`users.is_active` y `restaurant_staff.is_active`), bloqueando con `403` en `ContextHeaderGuard` y `getMe` a cuentas inactivas o `STAFF` sin asignaciones activas.
  2. **Categorización de Errores y Vistas por Rol:** Eliminado el fallback silencioso en `login/route.ts` (distinguiendo `401`, `403`, `429`, `502` y `503` con revocación inmediata en Gateway), hidratado `GET /api/auth/me` contra NestJS, añadido estado de error con botón *Reintentar* en `UserManagementTable`, retirado `X-Staff-Role` de `context-headers.ts` y habilitado enrutamiento/menú para `HOSTESS`, `WAITER` y `CASHIER` (`isFloorStaff`).
  3. **Tema Global SSR sin Parpadeo:** Persistido `reservas_color_mode` en cookie leída desde `RootLayout` (`layout.tsx`) e inyectada como `initialMode` en `Providers` / `ColorModeProvider`, reemplazando `component="a"` por `Link` (`next/link`).
  4. **Garantía TDD:** 100% de tests unitarios pasando en verde en todo el monorepo (`11/11 shared`, `51/51 backend`, `33/33 frontend` = **95/95 tests**) y `tsc --noEmit` sin errores.