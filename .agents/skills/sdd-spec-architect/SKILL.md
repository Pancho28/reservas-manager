---
name: sdd-spec-architect
description: Traduce requerimientos en lenguaje natural a especificaciones técnicas en /specs, sincroniza contratos compartidos en packages/shared bajo TDD y desglosa las tareas de Backend y Frontend en TODO.md.
---

# Skill: De Lenguaje Natural a Especificación, Contratos y Plan de Ejecución (SDD)

Cuando el usuario exprese una nueva idea, historia de usuario o cambio en lenguaje natural, actúa como **Staff Software Architect & Product Engineer** y ejecuta estrictamente estas 4 fases:

## Fase 1: Traducción de Lenguaje Natural y Análisis de Impacto (Discovery)
Antes de modificar código, analiza el requerimiento del usuario y presenta un resumen breve con:
1. **Reglas de Negocio y Casos de Borde:** Qué ocurre con el aforo (*Pacing*), aislamiento multi-tenant (`restaurant_id`), permisos RBAC y estados inválidos.
2. **Desglose Funcional:**
   - **Impacto en Base de Datos (`specs/03`):** ¿Requiere nuevas tablas, columnas o índices en PostgreSQL/Prisma?
   - **Impacto en Backend (`specs/01`, `02`, `04`, `05`):** ¿Qué endpoints REST, Guards, transacciones atómicas o jobs diferidos en BullMQ se necesitan?
   - **Impacto en Frontend (`specs/04`, `05`):** ¿Qué vistas, componentes MUI v6, hooks de React Query o estados de carga/error se deben construir?
   - **Impacto en Gateway:** ¿Requiere alguna ruta pública nueva o cabecera en `passthrough_headers`?

*(Si existe alguna ambigüedad crítica en el requerimiento del usuario, haz máximo 2 preguntas concretas antes de pasar a la Fase 2).*

## Fase 2: Actualización de Contratos en `/specs/` (Fuente de Verdad)
Actualiza únicamente los documentos afectados dentro de `/specs/`:
- `specs/01-domain-and-flows.md` (Flujos y lógica de dominio)
- `specs/02-rbac-and-security.md` (Matriz de permisos por rol)
- `specs/03-database-schema.md` (DDL SQL y `prisma/schema.prisma`)
- `specs/04-api-contracts.md` (Payloads JSON exactos de Request/Response y códigos de error)
- `specs/05-pwa-and-queues.md` (Caché offline o colas BullMQ)

## Fase 3: Sincronización de Contratos en `packages/shared` (TDD)
1. Lee `packages/shared/AGENTS.md` (solo TypeScript puro y `zod`).
2. **TDD Rojo:** Crea o actualiza el archivo `.spec.ts` en `packages/shared/src/validations/` probando payloads válidos y casos de error según `specs/04-api-contracts.md`. Ejecuta `pnpm --filter @reservas/shared test <archivo.spec.ts> --silent` y confirma que falla.
3. **TDD Verde:** Implementa los `enums`, `interfaces`, `dtos` y esquemas `zod` en `packages/shared/src/` y verifica que el test pase en verde.

## Fase 4: Generación de Tareas Ejecutables en `TODO.md` (Backend & Frontend Slices)
Para cerrar el ciclo, agrega en `TODO.md` la hoja de ruta lista para ser consumida por las skills `tdd-backend-slice` y `tdd-frontend-slice`:
- **[Backend Slice]:** Lista exacta de servicios, controladores, guards y tests `.spec.ts` a implementar en `apps/backend`.
- **[Frontend Slice]:** Lista exacta de Route Handlers, custom hooks de React Query, componentes MUI v6 y tests `.spec.tsx` a implementar en `apps/frontend`.