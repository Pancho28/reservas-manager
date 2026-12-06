# Especificación Técnica Maestra (SPEC.md)
## Proyecto: ReservasManager (SaaS Multi-tenant de Reservas & Floor Management)
### Versión: 1.0.0 — Arquitectura & Diseño de Sistema (SDD)
**Estado:** Aprobado para Implementación  
**Líder Técnico & Arquitecto:** Staff Software Architect  

---

## 1. Resumen Ejecutivo del Producto

**ReservasManager** es una plataforma SaaS multi-tenant diseñada para digitalizar, optimizar y automatizar el ciclo integral de reservas en restaurantes de alta rotación y gastronomía de experiencia:
1. **Marketplace & Motor de Descubrimiento Público:** Exploración por ciudades (`CITIES`), horarios y disponibilidad en tiempo real.
2. **Motor de Reservas Dual (`USERS` vs. `GUESTS`):** Reserva con o sin cuenta, autogestión vía `manage_token` criptográfico y reclamo atómico de historial (*Account Claiming*) sin borrado físico.
3. **Control Inteligente de Pacing & Capacidad de Cocina:** Control de aforo por bloques de 30/60 minutos (`max_pax_per_slot`) según turnos operativos (`OPERATING_HOURS`).
4. **Panel de Gestión de Sala (Hostess PWA 2D):** PWA en orientación horizontal (*landscape*) con cuadrícula 2D (`grid_x`, `grid_y`), zonas (`RESTAURANT_ZONES`) y máquina de estados (`AVAILABLE`, `RESERVED`, `OCCUPIED`, `CLEANING`).
5. **Bucle de Feedback Automatizado (Review Engine):** Disparo de *delayed job* a 24 horas en BullMQ/Redis (`review-dispatch`) tras cambiar la reserva a `ATTENDED`, evaluando Comida, Ambiente y Servicio (1 a 5).

---

## 2. Índice de Especificaciones Modulares (`/specs`)

Para evitar saturar la ventana de contexto del asistente de IA, la especificación detallada está particionada en 5 documentos canónicos dentro del directorio `/specs/`. **El agente debe consultar únicamente el documento relevante para la tarea actual:**

| Documento | Contenido Técnico | Cuándo leerlo |
| :--- | :--- | :--- |
| **`specs/01-domain-and-flows.md`** | Casos de uso detallados, flujo dual (`USERS`/`GUESTS`), fórmula matemática del *Kitchen Pacing Engine*, máquina de estados de mesas y lógica del bucle de reseñas. | Al programar servicios de dominio, lógica de negocio o flujos de reserva. |
| **`specs/02-rbac-and-security.md`** | Matriz RBAC (`SUPERADMIN`, `STAFF`, `CUSTOMER`, `RESTAURANT_ADMIN`, `HOSTESS`), Context Headers del API Gateway, algoritmo Client-Generated UUID con compensación local, topología en Railway y cookies `HttpOnly`. | Al tocar Guards, autenticación, creación de usuarios, permisos o Route Handlers de sesión. |
| **`specs/03-database-schema.md`** | Diagrama Entidad-Relación (Mermaid), DDL completo de PostgreSQL 16 (índices, checks, enums) y archivo `schema.prisma` canónico. | Al crear/modificar consultas Prisma, migraciones, semillas o transacciones. |
| **`specs/04-api-contracts.md`** | Contratos REST detallados (`/auth`, `/users`, `/marketplace`, `/reservations`, `/floor-management`, `/reviews`) con Request Bodies, Query Params, Responses y códigos HTTP. | Al programar controladores NestJS, DTOs, esquemas Zod en `@reservas/shared` o hooks de React Query. |
| **`specs/05-pwa-and-queues.md`** | Configuración de `@ducanh2912/next-pwa` (`NetworkFirst`, `StaleWhileRevalidate`), layout Tablet Landscape (70%/30%, touch targets `48x48px`) y diagrama de secuencia de BullMQ + Redis. | Al desarrollar vistas de Hostess, Service Worker o Workers asíncronos de BullMQ. |

---

## 3. Hoja de Ruta por Módulos (Vertical Slices)

El desarrollo sigue estrictamente este orden cronológico bajo el ciclo **SDD + TDD**:

- **Fase 0:** Cimientos del Monorepo (`pnpm`), Docker Compose (Postgres 16 + Redis 7), Prisma y `@reservas/shared`.
- **Módulo 1 (Autenticación, Usuarios & Gateway Bridge):** Auto-registro (`POST /auth/register`), staff por `RESTAURANT_ADMIN` (`POST /users/staff`), admins por `SUPERADMIN` (`POST /users/admin`), compensación UUID con Gateway, reclamo de `GUESTS` y vistas `/registro` y `/admin/usuarios`.
- **Módulo 2 (Marketplace & Descubrimiento Público):** Catálogo de ciudades y restaurantes, landing SEO y perfil de local.
- **Módulo 3 (Motor de Pacing y Disponibilidad):** Algoritmo de aforo por ventanas de 30m y selector de slots horarios.
- **Módulo 4 (Motor de Reservas Dual):** Transacción atómica Customer/Guest, `manage_token` y autogestión (`/reservas/gestionar/:token`).
- **Módulo 5 (Gestión Visual de Sala - Hostess PWA 2D):** Lienzo 2D interactivo, cambio de estados de mesa, check-in (`ATTENDED`), walk-ins y caché offline.
- **Módulo 6 (Reseñas & Pipeline BullMQ):** Worker diferido a 24h (`review-dispatch`), email transaccional y calificación tridimensional con recálculo de `avg_rating`.

> **Nota Operativa:** Las tareas en curso de la sesión actual, pruebas manuales pendientes y diagnósticos de bugs activos se gestionan en el archivo **`TODO.md`** de la raíz para mantener inmutable esta especificación.