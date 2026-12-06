---
name: tdd-backend-slice
description: Implementa módulos, servicios, controladores, guards o workers de BullMQ en apps/backend (NestJS + Prisma + Redis) siguiendo estrictamente el ciclo SDD + TDD.
---

# Skill: Desarrollo de Vertical Slice en Backend (NestJS + Prisma + BullMQ TDD)

Cuando se active esta skill, desarrolla la funcionalidad solicitada en `apps/backend` cumpliendo esta lista de verificación obligatoria:

## Paso 1: Carga de Contexto y Reglas (SDD)
1. Lee `apps/backend/AGENTS.md`.
2. Consulta el contrato del endpoint en `specs/04-api-contracts.md` y la matriz de permisos en `specs/02-rbac-and-security.md`.
3. Si el módulo toca lógica de dominio compleja (Pacing Engine, Check-in, Reclamo de cuenta Guest o Reseñas), lee `specs/01-domain-and-flows.md`.

## Paso 2: Verificación de Restricciones Críticas de Arquitectura
Antes de escribir código, verifica que tu diseño respete:
- **Aislamiento Multi-Tenant:** Toda consulta a `tables`, `restaurant_zones`, `reservations` u `operating_hours` filtra por `restaurant_id`.
- **Guards Perimetrales y Roles en BD:** Validación obligatoria de `X-Internal-Api-Key`, `X-User-Id`, `X-User-Role` y `X-Restaurant-Id`. **Prohibido** aceptar o confiar en `X-Staff-Role` por cabecera HTTP; el rol operativo del restaurante se resuelve contra `restaurant_staff` en PostgreSQL mediante `RestaurantTenantGuard`.
- **Prohibición de Hard-Deletes:** Prohibido usar `DELETE` en `reservations` y `guests`.
- **Transacciones Atómicas:** Uso de `prisma.$transaction` cuando se verifique aforo + inserción de reserva, reclamo de `guests` o recálculo de `avg_rating`.
- **BullMQ 24h Delay:** En check-in (`ATTENDED`), encolar en `review-dispatch` con `{ delay: 86_400_000 }`.

## Paso 3: Ciclo TDD en Backend (Red ➔ Green ➔ Refactor)
1. **Fase Roja (TDD Red):**
   - Crea primero el archivo `<modulo>.service.spec.ts` (y `<modulo>.controller.spec.ts` o `<worker>.spec.ts`).
   - Mockea `PrismaService` (incluyendo `$transaction`), clientes HTTP al Gateway y colas de BullMQ (`@InjectQueue('review-dispatch')`).
   - **Prohibido usar timers reales o Redis real en tests unitarios:** Verifica que `queue.add` sea llamado con el nombre del job, el payload exacto y `{ delay: 86400000 }`.
   - Ejecuta `pnpm --filter @reservas/backend test <archivo.spec.ts> --silent` y confirma que falla.
2. **Fase Verde (TDD Green):**
   - Implementa DTOs (validados con `class-validator` o sincronizados con `@reservas/shared`), el Servicio y el Controlador.
   - Asegura que las excepciones lancen códigos HTTP semánticos (`ConflictException`, `ForbiddenException`, `NotFoundException`) compatibles con `HttpExceptionFilter`.
3. **Fase Refactor y Cierre:**
   - Ejecuta `pnpm --filter @reservas/backend test --silent` y `pnpm --filter @reservas/backend exec tsc --noEmit` confirmando el 100% de tests en verde y 0 errores de tipos.