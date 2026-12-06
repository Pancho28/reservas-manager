# Reglas de Ingeniería Backend (apps/backend/AGENTS.md)
## Stack: NestJS (Modular Monolith) + PostgreSQL 16 (Prisma) + Redis 7 (BullMQ)

---

## 1. Arquitectura Modular y Seguridad Perimetral (Zero Trust)

1. **Aislamiento de Módulos:**
   - Módulos de dominio: `auth`, `users`, `marketplace`, `pacing-engine`, `reservations`, `floor-management`, `reviews`, `mail`.
   - Prohibido que un módulo acceda a tablas o modelos de otro módulo directamente; debe usar servicios exportados o eventos de dominio.
2. **Validación de Context Headers y Resolución de Roles en BD:**
   - El backend opera en red privada detrás del API Gateway en Go.
   - Todo endpoint debe validar `X-Internal-Api-Key` mediante `InternalApiKeyGuard` / `ContextHeaderGuard` para garantizar que la petición provino del Gateway.
   - **Mapeo de `X-User-Role` (Gateway ➔ NestJS):**
     - Si el Gateway envía `X-User-Role: "admin"` ➔ NestJS asigna automáticamente `systemRole = SUPERADMIN`.
     - Si el Gateway envía `X-User-Role: "user"` ➔ NestJS obtiene el `system_role` (`CUSTOMER` o `STAFF`) de la tabla `users` usando `X-User-Id`.
   - **Prohibición de `X-Staff-Role` por Header HTTP:**
     - El rol de restaurante (`RESTAURANT_ADMIN`, `HOSTESS`, `WAITER`, `CASHIER`) **nunca** viene por cabecera HTTP.
     - El `RestaurantTenantGuard` toma `X-User-Id` (sellado por el Gateway) y `X-Restaurant-Id` (enviado por el frontend vía `passthrough_headers`), consulta la tabla `restaurant_staff` (`is_active = true`) y adjunta el `staffRole` real a `request.user`.
3. **Aislamiento Multi-Tenant:**
   - Ninguna consulta sobre `tables`, `restaurant_zones`, `reservations` u `operating_hours` puede ejecutarse sin filtrar explícitamente por el `restaurant_id` verificado.

---

## 2. Reglas Críticas de Base de Datos e Integridad

1. **Prohibición Absoluta de Hard-Deletes:**
   - **PROHIBIDO ejecutar `DELETE` en `reservations` y `guests`.**
   - Cancelar una reserva solo transiciona `status = 'CANCELLED'`.
   - Reclamo de cuenta (*Account Claiming*): Cuando un `guest` se registra en `users`, vincular mediante `UPDATE guests SET user_id = :userId WHERE email = :email AND user_id IS NULL`.
2. **Orquestación de Usuarios con el Gateway (Client-Generated UUID):**
   - Generar `UUIDv4` en memoria en el backend antes de persistir.
   - Orden estricto: 1) Insertar en PostgreSQL (`users` y `restaurant_staff`) ➔ 2) Llamar al Gateway (`POST /auth/admin/users` o `/auth/register`) ➔ 3) Si el Gateway falla, ejecutar compensación local inmediata (`DELETE FROM users WHERE id = :userId`) en el bloque `catch` y lanzar `502/503`.
3. **Jerarquía de Creación de Usuarios:**
   - Prohibido crear usuarios `SUPERADMIN` por API.
   - Un `RESTAURANT_ADMIN` solo puede crear `HOSTESS`, `WAITER` o `CASHIER` para su propio `X-Restaurant-Id`. Si intenta crear otro `RESTAURANT_ADMIN` o `SUPERADMIN`, lanzar `403 Forbidden`.
4. **Transacciones Atómicas (`prisma.$transaction`):**
   - Obligatorias en: creación de reservas + verificación de aforo (*Pacing Engine*), auto-registro con reclamo de `guests`, y creación de `reviews` + recálculo de `avg_rating` y `total_reviews` en `restaurants`.

---

## 3. Reglas de TDD para Backend y Eventos con Delay (BullMQ)

1. **Ejecución Aislada de Tests y Verificación de Tipos:**
   - Comando para correr un test específico sin saturar consola: `pnpm --filter @reservas/backend test <nombre.spec.ts> --silent`
   - Al cerrar cambios en el paquete, verificar suite completa y compilación: `pnpm --filter @reservas/backend test --silent` y `pnpm --filter @reservas/backend exec tsc --noEmit`.
2. **Testing de BullMQ y Eventos Diferidos (24h Delay):**
   - Cuando una reserva pasa a `ATTENDED`, nunca ejecutar envíos de email en el hilo HTTP. Encolar en `review-dispatch` con `{ delay: 86_400_000 }`.
   - **Regla TDD para Productores:** En los `.spec.ts` de servicios (ej. `FloorManagementService`), **SIEMPRE mockear la cola de BullMQ** (`@InjectQueue('review-dispatch')`) y verificar con `expect(queueMock.add).toHaveBeenCalledWith('send-review-invitation', payload, { delay: 86400000 })`.
   - **Regla TDD para Consumidores (Workers):** Testear el `ReviewDelayedWorker` invocando directamente su método `process(mockJob)` con Prisma y MailService mockeados. **Prohibido usar timers reales o esperar tiempos en pruebas unitarias.**
3. **Formato de Excepciones:**
   - Todo error debe pasar por `HttpExceptionFilter` devolviendo `{ statusCode, error, message, timestamp, path }`.