---
name: tdd-frontend-slice
description: Desarrolla páginas, componentes MUI v6, hooks de TanStack Query, formularios Zod y vistas PWA en apps/frontend siguiendo el sistema de Design Tokens y el ciclo SDD + TDD.
---

# Skill: Desarrollo de Vertical Slice en Frontend (Next.js + MUI v6 + Design Tokens TDD)

Cuando se active esta skill, construye la funcionalidad en `apps/frontend` siguiendo estrictamente estos pasos:

## Paso 1: Carga de Contexto y Contratos (SDD)
1. Lee `apps/frontend/AGENTS.md` y revisa los tokens del tema en `apps/frontend/src/lib/theme/` (si existe, o créalo/ajústalo según las reglas).
2. Lee el contrato del endpoint a consumir en `specs/04-api-contracts.md`.
3. Si la vista pertenece al panel de Hostess (`(hostess)`), lee obligatoriamente `specs/05-pwa-and-queues.md`.

## Paso 2: Reglas de Sistema de Diseño y Tokens (Cero Hardcoding)
1. **Theming Centralizado:**
   - Prohibido usar hojas `.css` o colores hexadecimales directos (`#...`) en los componentes.
   - Usa únicamente propiedades semánticas del tema en `sx` o `styled` (`bgcolor: 'background.paper'`, `color: 'text.primary'`, `borderColor: 'divider'`, `color: 'primary.main'`).
2. **Adaptación de Estética:**
   - **Marketplace / Booking:** Diseño cálido y editorial, tarjetas con elevación sutil, `Skeleton` para estados `isLoading` y feedback claro.
   - **Hostess Tablet Landscape:** Diseño oscuro de alto contraste, layout 70% Canvas 2D (`grid_x`, `grid_y`) / 30% Drawer lateral, y touch targets mínimos de `48px x 48px`.

## Paso 3: Ciclo TDD en Frontend (Red ➔ Green ➔ Refactor)
1. **Fase Roja (TDD Red):**
   - Crea el archivo `<componente-o-hook>.spec.tsx` usando Jest y `@testing-library/react`.
   - Define pruebas para:
     - Estado de carga (`isLoading`), renderizado exitoso de datos y manejo de errores.
     - Validación de formularios (`react-hook-form` + esquemas Zod de `@reservas/shared`).
     - Visibilidad condicional según el rol del usuario (`SUPERADMIN`, `RESTAURANT_ADMIN`, `HOSTESS`, `CUSTOMER`).
   - Ejecuta `pnpm --filter @reservas/frontend test <archivo.spec.tsx> --silent` y verifica que falle.
2. **Fase Verde (TDD Green):**
   - **Capa de Datos:** Crea el Route Handler en `src/app/api/` (si requiere leer cookies `HttpOnly`) y el custom hook de `@tanstack/react-query` en `src/hooks/` con sus Query Keys tipadas e invalidación de caché (`invalidateQueries`, o `setQueryData` antes de limpiar estados locales en guardados por lote para evitar parpadeos).
   - **Notificaciones (`notistack`):** Notifica toda acción del usuario exclusivamente con `enqueueSnackbar` (`success` verde para éxito, `warning` amarilla para validaciones/errores recuperables o avisos previos, `error` roja para fallos críticos/servidor). Prohibido usar `<Alert>` para responder a acciones o duplicar `<Alert>` + `notistack`.
   - **Capa UI, Fechas y Ayudas en Formularios:** Construye el componente o página con Material UI v6 respetando los tokens del tema:
     - **Entradas de texto:** Incluir `helperText`, `placeholder`, estado `error` por campo y atributos de formato (`type="email"|"tel"|"url"|"number"`, `inputMode`, `min`/`max`/`step`, `maxLength`).
     - **Fechas `dd/mm/yyyy`:** Prohibido `<input type="date">` nativo; usar `DateField` para selectores y `formatIsoDateToDisplay` para toda fecha visible en UI (`YYYY-MM-DD` solo en payloads API).
     - **UX segura y consistente:** Diálogo de confirmación antes de acciones destructivas (`Tooltip` si el botón está deshabilitado), guardado por lote en arrastres 2D, misma variante (`outlined`) en botones de igual jerarquía y botón directo de regreso en vistas inmersivas.
3. **Fase Refactor y Cierre:**
   - Ejecuta `pnpm --filter @reservas/frontend test --silent` y `pnpm --filter @reservas/frontend exec tsc --noEmit` hasta que todas las pruebas y tipos pasen sin errores.