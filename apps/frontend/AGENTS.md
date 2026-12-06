# Reglas de Ingeniería Frontend (apps/frontend/AGENTS.md)
## Stack: Next.js 14/15 (App Router) + Material UI v6 + TanStack Query + PWA

---

## 1. Sistema de Diseño, Tokens y Estética Visual (MUI v6)

1. **Cero CSS Externo y Cero Colores Hardcodeados:**
   - Prohibido crear archivos `.css` o `.module.css` redundantes.
   - **Prohibido escribir códigos hexadecimales (`#...`) o `rgb()` directamente en los componentes.**
   - Todo color, espaciado, radio de borde y sombra debe consumirse desde los tokens del tema centralizado en `src/lib/theme/tokens.ts` a través de `createTheme` (ej. `bgcolor: 'background.paper'`, `color: 'primary.main'`, `borderColor: 'divider'`). Así, cualquier cambio de paleta en `tokens.ts` se refleja instantáneamente en toda la aplicación.

2. **Identidad Visual Dual por Contexto:**
   - **Marketplace Público y Reservas (`(marketplace)`, `(booking)`):**
     - Estética gastronómica editorial, elegante y cálida.
     - Tarjetas con bordes redondeados (`borderRadius` del tema), sombras suaves de elevación, transiciones fluidas en `:hover` y `Skeleton` de MUI durante los estados de carga.
     - Jerarquía tipográfica clara: títulos expresivos (`Outfit`) y cuerpo de alta legibilidad (`Inter`).
   - **Panel Operativo Hostess PWA (`(hostess)`):**
     - Orientado a tablets en horizontal (*landscape* `1024x768` / `1280x800`) en entornos de salón con baja iluminación (modo oscuro nativo `#0F172A` / `#1E293B` desde tokens).
     - Touch targets mínimos obligatorios de `48px x 48px` en mesas del canvas 2D (`grid_x`, `grid_y`) y botones de acción rápida (`Sentar`, `Liberar`, `Limpiar`).
     - Colores semánticos de estado de mesa consumidos del tema: `AVAILABLE` (`success.main`), `RESERVED` (`info.main`), `OCCUPIED` (`warning.main`), `CLEANING` (`secondary.main`).
     - Layout dividido: 70% izquierda para el lienzo 2D de sala, 30% derecha para el Drawer persistente de reservas y walk-ins.

---

## 2. Estado, Fetching, Notificaciones, Formularios y PWA

1. **TanStack React Query:**
   - Toda llamada HTTP a Route Handlers o Gateway debe encapsularse en custom hooks dentro de `src/hooks/`.
   - Centralizar las Query Keys en constantes tipadas (ej. `restaurantKeys.availability(slug, date)`).
   - Invalidar queries explícitamente tras cada mutación exitosa (`queryClient.invalidateQueries`).
2. **Notificaciones de Acciones con `notistack` (Cero `<Alert>` en Respuesta a Acciones):**
   - Toda acción disparada por el usuario (envío de formularios, mutaciones, cambio de estado, cierre de sesión, búsquedas bajo demanda) debe notificarse **exclusivamente mediante `notistack` (`enqueueSnackbar`)**.
   - **Prohibido** renderizar bloques `<Alert>` en pantalla para responder a acciones o errores de formulario, y **prohibido duplicar** `<Alert>` + `enqueueSnackbar`.
   - **Semántica obligatoria de variantes (`variant`):**
     - `success` (verde): acción completada con éxito (incluyendo desactivaciones o cierres de sesión exitosos).
     - `warning` (amarilla): error recuperable de validación, búsqueda sin resultados o aviso que requiere un paso previo del usuario (ej. iniciar sesión porque el correo ya está registrado).
     - `error` (roja): error crítico, fallo de red/servidor o acción bloqueada/no realizable.
   - Los bloques `<Alert>` estáticos solo están permitidos para **errores de carga inicial de vista** o **banners permanentes de contexto** (ej. modo solo lectura de un rol, resumen informativo fijo).
3. **Formularios, Validaciones y Ayudas de Formato por Campo:**
   - Usar `react-hook-form` con `@hookform/resolvers/zod` (o validación con esquemas Zod de `@reservas/shared`) manteniendo las ayudas de entrada **separadas e independientes** de las notificaciones `notistack`.
   - Todo campo de texto (`TextField`, `DateField`) debe incluir ayuda orientativa en línea (`helperText`, `placeholder`), reflejar errores específicos en el propio campo (`error={Boolean(fieldError)}` + mensaje en `helperText`), y definir las restricciones de formato correspondientes a su tipo de dato:
     - **Correos:** `type="email"` e `inputProps={{ inputMode: 'email' }}`.
     - **Teléfonos:** `type="tel"`, `inputProps={{ inputMode: 'tel', maxLength: 30 }}` y `helperText` indicando formato numérico/prefijo.
     - **Números enteros / aforos / capacidades:** `type="number"`, `inputProps={{ min, max, step: 1, inputMode: 'numeric' }}` y rango explícito en `helperText`.
     - **Fechas (`dd/mm/yyyy` transversal en entradas y vistas):** **Prohibido usar `<input type="date">` nativo.** Para entradas usar `DateField` (`dd/mm/yyyy`, `inputMode: 'numeric'`, `maxLength: 10`), y para **toda fecha visible en pantalla** (tablas, tarjetas, encabezados, reseñas, modales) formatear en `dd/mm/yyyy` (`formatIsoDateToDisplay`), reservando `YYYY-MM-DD` exclusivamente para payloads y queries de API.
     - **URLs y textos acotados:** `type="url"` para enlaces, y `maxLength` con contador (`0/N caracteres`) en notas, motivos o comentarios.
4. **Patrones de Interacción UX, Confirmación y Cero Parpadeo (*Zero-Flicker*):**
   - **Confirmación en acciones destructivas:** Prohibido ejecutar eliminaciones inmediatas al primer clic. Toda acción de borrado debe pasar por un diálogo de confirmación explícito para evitar *miss-clicks*; si un botón destructivo está deshabilitado por reglas de negocio (ej. zona con mesas asociadas), envolverlo en un `Tooltip` explicando el motivo.
   - **Guardado por lote en ediciones continuas (Drag & Drop / Lienzos 2D):** No disparar una petición HTTP por cada arrastre o movimiento individual. Acumular los cambios en un estado borrador (`pending`) con barra de confirmación/descarte, enviar una única mutación por lote y actualizar sincrónicamente la caché de React Query (`queryClient.setQueryData`) con la respuesta antes de limpiar el estado local para eliminar cualquier parpadeo visual (*flicker*).
   - **Jerarquía de botones y navegación de retorno:** Acciones de igual jerarquía en una barra de herramientas comparten la misma variante (`outlined`) para que ninguna domine artificialmente. Toda vista operativa inmersiva que saque al usuario del menú habitual (ej. pasar de `/admin/sala` a `/hostess/sala`) debe incluir un botón inmediato de regreso.
5. **Autenticación y Cookies `HttpOnly`:**
   - Prohibido almacenar tokens JWT en `localStorage` o `sessionStorage`.
   - Toda gestión de sesión se realiza mediante cookies `HttpOnly`, `Secure`, `SameSite=Lax` a través de los Route Handlers en `src/app/api/auth/*`.
6. **Service Worker y Soporte Offline (`@ducanh2912/next-pwa`):**
   - Mantener estrategia `NetworkFirst` (timeout 3s) para `/api/v1/floor-management/*` y `/api/v1/reservations/today/*`.

---

## 3. Reglas de TDD en Frontend

1. **Ejecución Aislada y Verificación de Tipos:**
   - Correr pruebas unitarias con: `pnpm --filter @reservas/frontend test <archivo.spec.tsx> --silent`.
   - Al cerrar cambios en el paquete, verificar la suite completa y compilación estricta: `pnpm --filter @reservas/frontend test --silent` y `pnpm --filter @reservas/frontend exec tsc --noEmit`.
2. **Enfoque de Pruebas (`@testing-library/react`):**
   - Testear comportamiento e interacción del usuario (renderizado por rol RBAC, validación de formularios Zod, notificaciones `notistack`, estados de carga/error de hooks), nunca detalles internos de implementación de MUI ni el Service Worker en pruebas unitarias.