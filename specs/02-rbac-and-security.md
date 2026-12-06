# Matriz RBAC, Seguridad Perimetral y Topología (`02-rbac-and-security.md`)
## Proyecto: ReservasManager

---

## 1. Roles Globales e Internos

| Rol | Alcance | Descripción y Capacidades |
| :--- | :--- | :--- |
| **`SUPERADMIN`** | Plataforma Global | Acceso irrestricto a todas las entidades, configuración de ciudades (`CITIES`), alta/baja de restaurantes, analítica transversal y auditoría global. (Mapeado desde `X-User-Role: "admin"` del Gateway). |
| **`STAFF`** | Global (Usuario) | Identificador en `USERS.system_role` que habilita a un usuario a poseer asignaciones laborales en uno o múltiples restaurantes vía `RESTAURANT_STAFF`. |
| **`CUSTOMER`** | Global (Comensal) | Usuario estándar registrado que realiza reservas, gestiona su perfil y visualiza su historial de visitas y reseñas. |
| **`RESTAURANT_ADMIN`** | Local / Tenant | Administrador del restaurante. Configura zonas (`RESTAURANT_ZONES`), mesas (`TABLES`), horarios de operación (`OPERATING_HOURS`), parámetros de aforo (`max_pax_per_slot`) y gestiona el personal de sala. |
| **`HOSTESS`** | Local / Tenant | Personal de recepción y sala. Gestiona el plano interactivo de mesas, asigna mesas a reservas, efectúa check-in de comensales (`ATTENDED`), atiende *walk-ins* y gestiona estados de mesa. |
| **`WAITER`** | Local / Tenant | Acceso en **solo lectura** al plano de sala 2D (`GET /api/v1/floor-management/layout` y `/hostess/sala`), sin acciones de check-in ni modificación de estados/mesas. *(Fases posteriores: visualización de comandas y consumo activo por mesa)*. |
| **`CASHIER`** | Local / Tenant | *(Preparado para fases posteriores)*. Cierre de cuenta y confirmación de liberación de mesa. |

---

## 2. Matriz de Permisos por Endpoint / Módulo

| Módulo / Acción | Endpoint | Público / Guest | CUSTOMER | HOSTESS | RESTAURANT_ADMIN | SUPERADMIN |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| **Catálogo Ciudades** | `GET /api/v1/marketplace/cities` | Lectura | Lectura | Lectura | Lectura | CRUD |
| **Catálogo Restaurantes**| `GET /api/v1/marketplace/restaurants` | Lectura | Lectura | Lectura | Lectura | CRUD |
| **Verificar Disponibilidad**| `GET /api/v1/marketplace/restaurants/:slug/availability` | Consulta | Consulta | Consulta | Consulta | Consulta |
| **Crear Reserva** | `POST /api/v1/reservations` | (Guest) | (Customer) | (Walk-in) | Sí | Sí |
| **Gestionar Reserva Propia**| `GET/PATCH /api/v1/reservations/manage/:token` | Vía Token | Vía Token | Sí | Sí | Sí |
| **Listar Reservas de Usuario**| `GET /api/v1/reservations/my` | ❌ | Propias | ❌ | ❌ | Todas |
| **Gestión de Sala (Mesas/Zonas)**| `GET/PATCH /api/v1/floor-management/*` | ❌ | ❌ | Operativo | Total | Total |
| **Configurar Horarios & Pacing**| `PUT /api/v1/restaurants/:id/operating-hours` | ❌ | ❌ | ❌ | Propio | Total |
| **Emitir Reseña Post-Visita**| `POST /api/v1/reviews` | Vía Token | Vía Auth | ❌ | ❌ | Sí |
| **Auditoría & Métricas SaaS**| `GET /api/v1/admin/analytics` | ❌ | ❌ | ❌ | ❌ | Total |

> **Nota `WAITER`:** El rol `WAITER` tiene permiso exclusivamente de lectura en `GET /api/v1/floor-management/layout` (`/hostess/sala` en modo solo lectura); todas las operaciones de escritura (`PATCH /tables/:id/status`, `PATCH /reservations/:id/check-in` y CRUD de zonas/mesas) permanecen bloqueadas con `403 Forbidden`.

---

## 3. Seguridad Perimetral, Gateway Claims & Context Headers

Todas las peticiones externas atraviesan el **API Gateway en Go** encargado de la validación JWT, rate limiting y saneamiento anti-spoofing. El Gateway purga cualquier cabecera `X-*` enviada por el cliente salvo aquellas declaradas en `passthrough_headers` (`X-Restaurant-Id`, `X-Timezone`).

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Cliente (PWA / Web)
    participant Gateway as API Gateway (Go)
    participant Nest as NestJS Backend (Modular Monolith)
    participant DB as PostgreSQL

    Cliente->>Gateway: HTTP Request (vía Next.js BFF -> /reservas/api/v1/*) + Bearer JWT + X-Client-Id + X-Restaurant-Id + X-Forwarded-For
    Note over Gateway: 1. Valida firma JWT y sesión en Redis (o regla en public_paths)<br/>2. Purga cabeceras X-* no autorizadas (Anti-Spoofing)<br/>3. Permite paso de X-Restaurant-Id y X-Timezone (passthrough_headers)<br/>4. Inyecta X-Internal-Api-Key, X-User-Id, X-User-Email, X-User-Role ("user"|"admin")
    Gateway->>Nest: Request propagada con Headers Verificados
    Note over Nest: NestJS Guards verifican:<br/>1. InternalApiKeyGuard global (Exige X-Internal-Api-Key en el 100% de rutas salvo /health)<br/>2. ContextHeaderGuard (Valida X-User-Id y X-User-Role en rutas autenticadas)<br/>3. RestaurantTenantGuard (Cruza X-User-Id + X-Restaurant-Id en BD)<br/>4. RolesGuard (@Roles)
    Nest->>DB: Ejecución con aislamiento por tenant (restaurant_id)
    DB-->>Nest: Data
    Nest-->>Gateway: HTTP 200/201 Response
    Gateway-->>Cliente: HTTP 200/201 Response
```

### 3.1. Cabeceras Recibidas por NestJS desde el Gateway:
1. **Inyectadas y selladas por el Gateway (Confianza Absoluta):**
   - `X-Internal-Api-Key`: Secreto compartido que certifica que la petición vino exclusivamente del Gateway.
   - `X-User-Id`: Identificador único (`UUIDv4`) del usuario autenticado.
   - `X-User-Email`: Correo electrónico verificado del usuario.
   - `X-User-Role`: Rol global en el Gateway (`"admin"` o `"user"`).
   - `X-Request-Id`: UUID único de trazabilidad.
2. **Enviadas por el Frontend y filtradas vía `passthrough_headers` (Contexto a validar en BD):**
   - `X-Restaurant-Id`: Identificador del restaurante activo sobre el cual desea operar el usuario en el frontend.
   - **Prohibición de `X-Staff-Role` por cabecera HTTP:** El rol de negocio (`RESTAURANT_ADMIN`, `HOSTESS`, `WAITER`, `CASHIER`) **nunca** se recibe por cabecera desde el exterior. El `RestaurantTenantGuard` de NestJS lo resuelve internamente consultando la tabla `restaurant_staff` mediante `(user_id = X-User-Id, restaurant_id = X-Restaurant-Id, is_active = true)` y lo adjunta a `request.user`.

---

## 4. Definiciones de Identidad, Gateway IdP Genérico y Orquestación de Usuarios

### 4.1. Separación de Roles: Gateway IdP vs. Backend de Dominio
1. **Roles en el API Gateway (Agnóstico a Aplicaciones):**
   - El Gateway solo conoce dos roles globales:
     - `"admin"`: Administrador de plataforma central. En NestJS se traduce automáticamente a `systemRole = SUPERADMIN`.
     - `"user"`: Cualquier usuario autenticable de la aplicación. En NestJS su rol de dominio (`CUSTOMER` o `STAFF`) se resuelve contra la tabla local `users`.
2. **Roles de Dominio en ReservasManager Backend:**
   - `SUPERADMIN`: Control global del SaaS.
   - `CUSTOMER`: Comensal estándar de la plataforma.
   - `STAFF`: Personal laboral en restaurantes, especializado en la tabla `restaurant_staff` (`RESTAURANT_ADMIN`, `HOSTESS`, `WAITER`, `CASHIER`).

### 4.2. Estrategia de Identificadores: Client-Generated UUID y Orden de Creación
Para evitar usuarios huérfanos y garantizar consistencia entre el Backend y el Gateway:
1. **El Backend genera el `UUIDv4`:** Cuando un usuario es creado (por auto-registro o por un administrador), el Backend de ReservasManager genera el `userId` en memoria previo a cualquier operación.
2. **Orden de Creación: Persistencia Local en PostgreSQL primero ➡️ Sincronización con Gateway:**
   - **Paso 1 (Persistencia Local en PostgreSQL):** El backend valida todas las reglas de negocio e inserta al usuario en `users` (con `id = userId`) y `restaurant_staff` (si aplica).
   - **Paso 2 (Llamada al Gateway):** Con el registro creado localmente, el backend llama al Gateway (`POST /auth/admin/users` con `X-Gateway-Secret` o `/auth/register`) enviando `{ id: userId, email, password, client_id: "reservasmanager", role: "user" }`.
   - **Paso 3 (Éxito o Compensación Local Inmediata):**
     - Si el Gateway responde `201 Created`: El flujo concluye exitosamente.
     - Si la llamada al Gateway falla: El backend captura el error en su bloque `catch` y ejecuta de inmediato una **acción de compensación local**: `DELETE FROM users WHERE id = :userId` (revirtiendo por cascada cualquier asignación en `restaurant_staff`), respondiendo con HTTP `502/503`.
3. **Endpoint Administrativo de Contingencia en Gateway (`DELETE /auth/admin/users/:id`):**
   - Protegido con `X-Gateway-Secret` como respaldo administrativo o derecho al olvido.

### 4.3. Jerarquía y Restricciones Estrictas de Creación de Usuarios
1. **Auto-registro de Comensales (`CUSTOMER`):**
   - Público vía `/registro`. Unicidad por email (`409 Conflict` si ya existe).
   - **Reclamo de Historial de Invitados:** Al crearse el usuario, se ejecuta la transacción atómica:
     ```sql
     UPDATE guests 
     SET user_id = :userId 
     WHERE email = :email AND user_id IS NULL;
     ```
2. **Creación por Administrador de Restaurante (`RESTAURANT_ADMIN`):**
   - Solo puede crear personal para **su propio local** (`X-Restaurant-Id` validado en BD).
   - Roles permitidos: `HOSTESS`, `WAITER`, `CASHIER`.
   - **Restricción Inquebrantable:** Prohibido que un `RESTAURANT_ADMIN` cree otro `RESTAURANT_ADMIN` o `SUPERADMIN` (`403 Forbidden`).
3. **Creación por `SUPERADMIN`:**
   - Puede crear personal y asignar administradores de restaurante (`RESTAURANT_ADMIN`) para cualquier restaurante del sistema.
4. **Blindaje contra Creación de Superadministradores por API:**
   - Prohibida la creación de usuarios `SUPERADMIN` (o `"admin"` en el Gateway) mediante cualquier endpoint de la API.

---

## 5. Estrategia de Seguridad para Almacenamiento de Tokens en Frontend

1. **Cookies `HttpOnly` como Estándar Primario:**
   - El JWT devuelto por el Gateway se almacena en una cookie con `HttpOnly`, `Secure` y `SameSite=Lax`.
2. **Integración con Next.js (App Router):**
   - Las cookies `HttpOnly` se leen en Server Components, `middleware.ts` y Route Handlers (`/api/*`) para propagar las peticiones hacia el Gateway.

---

## 6. Arquitectura de Despliegue en Railway (Modelo Híbrido por Capas)

```mermaid
flowchart TD
    subgraph Internet ["Perímetro Público (Internet)"]
        Browser["Navegadores & Tablets PWA"]
    end

    subgraph RailwayProjectFrontends ["Railway Proyecto 1: Frontends Web"]
        FrontApp["Next.js App Router (Marketplace & PWA Hostess)"]
    end

    subgraph RailwayProjectCore ["Railway Proyecto 2: Core Platform & Backends (Red Privada)"]
        Gateway["API Gateway Go (Único Servicio Expuesto a Internet)"]
        NestBackend["Backend NestJS (Privado: http://reservas-backend.railway.internal:4000)"]
        DB[(PostgreSQL 16 - Privado)]
        Redis[(Redis 7 BullMQ - Privado)]
    end

    Browser -->|HTTPS| FrontApp
    Browser -->|HTTPS (Auth & Data Calls)| Gateway
    FrontApp -->|HTTPS SSR Calls| Gateway
    Gateway -->|HTTP Interno .railway.internal (Blindado)| NestBackend
    NestBackend -->|TCP Interno| DB
    NestBackend -->|TCP Interno| Redis
```

### 6.1. Aislamiento y Límites de Conexión en el Par 2 Compartido (PostgreSQL + Redis)
1. **PostgreSQL Compartido (Par 2 — BD lógica `reservas_manager_db`):**
   - El servidor PostgreSQL del Par 2 es compartido por `reservas-manager`, `asistente-citas` y futuros microservicios de dominio.
   - `PrismaService` debe garantizar que `DATABASE_URL` incluya siempre parámetros de acotación de pool (`connection_limit`, por defecto `10` o configurable vía `DATABASE_CONNECTION_LIMIT`, y `pool_timeout`, por defecto `15` segundos o configurable vía `DATABASE_POOL_TIMEOUT`), preservando cualquier valor explícito ya presente en la query string de `DATABASE_URL`.
2. **Redis Compartido (Par 2 — Índice lógico `REDIS_DB=0`):**
   - La instancia Redis del Par 2 se particiona por índice numérico (`0..15`), correspondiendo el índice `0` a `reservas-manager`.
   - `RedisDelayedReviewQueue` (`ReviewQueueModule`) debe resolver y validar explícitamente `REDIS_DB` en el rango `0..15` (fallback `0`) tanto en conexiones por `REDIS_HOST`/`REDIS_PORT` como cuando se defina `REDIS_DB` junto a `REDIS_URL`.