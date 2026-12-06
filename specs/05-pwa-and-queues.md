# PWA Tablet Landscape, Colas BullMQ y Estructura (`05-pwa-and-queues.md`)
## Proyecto: ReservasManager

---

## 1. Módulo PWA & Mobile Readiness (Tablet Landscape)

### 1.1. Configuración de Service Worker (`@ducanh2912/next-pwa`)
El panel de la Hostess opera en dispositivos móviles y tablets dentro del restaurante, expuesto a micro-cortes de red WiFi.
- **Estrategia de Caché Runtime:**
  - `NetworkFirst` con timeout de 3 segundos para los endpoints operativos:
    - `/api/v1/floor-management/*`
    - `/api/v1/reservations/today/*`
    - Si la red falla o está degradada, se sirve el snapshot en IndexedDB/CacheStorage para permitir consulta del mapa de sala sin bloquear la operativa del restaurante.
  - `StaleWhileRevalidate` para fuentes tipográficas (Google Fonts: Outfit / Inter) e íconos de Material UI.
  - `CacheFirst` para banners e imágenes de restaurantes (`cdn.reservasmanager.com`).

### 1.2. Adaptabilidad a Tablets en Modo Horizontal (*Landscape*)
1. **Viewport Lock (`manifest.json`):**
   ```json
   {
     "name": "ReservasManager Hostess",
     "short_name": "Hostess",
     "orientation": "landscape-primary",
     "display": "standalone",
     "background_color": "#0F172A",
     "theme_color": "#1E293B"
   }
   ```
2. **Dimensiones y Ergonomía Táctil:**
   - Touch targets mínimos de `48px x 48px` para todas las mesas y botones de acción rápida.
   - Layout horizontal dividido en 2 columnas principales:
     - **Columna Izquierda (70% viewport):** Lienzo del plano de sala interactivo en 2D con zoom suave y selección rápida de mesas.
     - **Columna Derecha (30% viewport):** *Drawer* persistente de reservas entrantes del bloque actual, lista de espera (*walk-ins*) y panel de detalles de mesa seleccionada con acciones de 1 toque: `Sentar`, `Liberar`, `Limpiar`.

---

## 2. Pipeline de Background Jobs (BullMQ + Redis)

> **Particionamiento en Redis Compartido (Par 2):** `ReviewQueueModule` (`RedisDelayedReviewQueue`) opera sobre el índice lógico asignado a `reservas-manager` (`REDIS_DB=0`, rango válido `0..15`). Al instanciar `ioredis` mediante `REDIS_HOST`/`REDIS_PORT` (o cuando `REDIS_DB` esté definido en el entorno), se inyecta explícitamente `db: resolveRedisDbIndex(process.env.REDIS_DB)` para garantizar aislamiento frente a otros microservicios del Par 2 (como `asistente-citas` en `/1`).

```mermaid
sequenceDiagram
    participant Hostess as Hostess Tablet
    participant API as NestJS ReservationService
    participant Queue as BullMQ (Redis)
    participant Worker as ReviewDelayedWorker
    participant Mailer as Resend / Nodemailer
    participant Guest as Comensal (Email)

    Hostess->>API: PATCH /check-in (status = ATTENDED)
    API->>API: UPDATE reservations SET status='ATTENDED', attended_at=NOW()
    API->>Queue: reviewQueue.add("send-review-invitation", payload, { delay: 86400000 })
    Note over Queue: Espera 24 Horas en Redis Sorted Set (zset)
    Queue-->>Worker: Dispara trabajo tras 24h
    Worker->>API: Valida que status siga siendo ATTENDED
    Worker->>Mailer: Envía plantilla con enlace y token
    Mailer-->>Guest: Email: "¿Cómo estuvo tu experiencia en La Trattoria Bella Vista?"
```

---

## 3. Arquitectura de Carpetas por Módulos (Vertical Slices)

```text
reservas-manager/
├── packages/
│   └── shared/                       # Contratos compartidos (TypeScript puro)
│       └── src/
│           ├── enums/                # SystemRole, StaffRole, TableStatus, ReservationStatus...
│           ├── interfaces/           # UserProfile, City, Restaurant, Zone, Table, Reservation...
│           └── validations/          # Esquemas Zod compartidos (login, reservas...)
├── apps/
│   ├── frontend/                     # Next.js App Router + MUI v6
│   │   └── src/
│   │       ├── app/
│   │       │   ├── (auth)/           # [MÓDULO 1] /login, /registro (Gateway Bridge)
│   │       │   ├── (marketplace)/    # [MÓDULO 2] /, /ciudades/:slug, /restaurantes/:slug
│   │       │   ├── (booking)/        # [MÓDULO 3 y 4] /reservar/:slug, /reservas/gestionar/:token
│   │       │   ├── (hostess)/        # [MÓDULO 5] /hostess/sala (Tablet PWA 2D)
│   │       │   └── (reviews)/        # [MÓDULO 6] /resenas/evaluar/:id
│   │       ├── components/           # Componentes MUI v6 organizados por dominio
│   │       ├── context/              # AuthContext (Sesión de Gateway, tokens, user profile)
│   │       ├── hooks/                # React Query hooks organizados por módulo
│   │       └── lib/                  # Cliente HTTP con interceptores hacia el Gateway
│   └── backend/                      # NestJS Monolito Modular
│       └── src/
│           ├── modules/
│           │   ├── auth/             # [MÓDULO 1] Guards perimetrales (ContextHeader, Tenant, Roles)
│           │   ├── users/            # [MÓDULO 1] Proyección local y sincronización de comensales
│           │   ├── marketplace/      # [MÓDULO 2] Catálogo de ciudades y restaurantes
│           │   ├── pacing-engine/    # [MÓDULO 3] Motor de slots (30m/60m) y aforo de cocina
│           │   ├── reservations/     # [MÓDULO 4] Transacción dual (Customer vs Guest), manage_token
│           │   ├── floor-management/ # [MÓDULO 5] Zonas, mesas 2D y máquina de estados
│           │   ├── reviews/          # [MÓDULO 6] Evaluaciones multidimensionales
│           │   └── mail/             # Servicio de emails transaccionales
│           └── jobs/                 # BullMQ Worker para delayed jobs a 24h
├── prisma/                           # PostgreSQL 16 canónico
└── docker-compose.yml                # Postgres 16 + Redis 7
```