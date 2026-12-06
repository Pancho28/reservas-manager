# Matriz RBAC, Seguridad Perimetral y Topología (`02-rbac-and-security.md`)
## Proyecto: ReservasManager

---

## 1. Roles Globales e Internos

| Rol | Alcance | Descripción y Capacidades |
| :--- | :--- | :--- |
| **`SUPERADMIN`** | Plataforma Global | Acceso irrestricto a todas las entidades, configuración de ciudades (`CITIES`), alta/baja de restaurantes, analítica transversal y auditoría global. |
| **`STAFF`** | Global (Usuario) | Identificador en `USERS.system_role` que habilita a un usuario a poseer asignaciones laborales en uno o múltiples restaurantes vía `RESTAURANT_STAFF`. |
| **`CUSTOMER`** | Global (Comensal) | Usuario estándar registrado que realiza reservas, gestiona su perfil y visualiza su historial de visitas y reseñas. |
| **`RESTAURANT_ADMIN`** | Local / Tenant | Administrador del restaurante. Configura zonas (`RESTAURANT_ZONES`), mesas (`TABLES`), horarios de operación (`OPERATING_HOURS`), parámetros de aforo (`max_pax_per_slot`) y gestiona el personal de sala. |
| **`HOSTESS`** | Local / Tenant | Personal de recepción y sala. Gestiona el plano interactivo de mesas, asigna mesas a reservas, efectúa check-in de comensales (`ATTENDED`), atiende *walk-ins* y gestiona estados de mesa. |
| **`WAITER`** | Local / Tenant | *(Preparado para fases posteriores)*. Visualización de comandas y estado de servicio por mesa asignada. |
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

---

## 3. Seguridad Perimetral, Gateway Claims & Context Headers

Todas las peticiones externas atraviesan un **API Gateway** perimetral encargado de la terminación TLS, rate limiting y validación de tokens JWT emitidos por el proveedor de identidad.

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Cliente (PWA / Web)
    participant Gateway as API Gateway (Proxy Inverso)
    participant Nest as NestJS Backend (Modular Monolith)
    participant DB as PostgreSQL

    Cliente->>Gateway: HTTP Request + Bearer JWT Token
    Note over Gateway: Valida firma JWT<br/>Valida claims: aud="reservas-manager-api", client_id, exp
    alt Token Inválido o Expirado
        Gateway-->>Cliente: 401 Unauthorized
    else Token Válido
        Note over Gateway: Inyecta Context Headers:<br/>X-User-Id: uuid<br/>X-User-Role: CUSTOMER | STAFF | SUPERADMIN<br/>X-Restaurant-Id: uuid (si aplica)<br/>X-Staff-Role: RESTAURANT_ADMIN | HOSTESS (si aplica)
        Gateway->>Nest: Request propagada con Headers Contextuales
        Note over Nest: NestJS Guards verifican:<br/>1. ContextHeaderGuard<br/>2. RolesGuard (@Roles)<br/>3. RestaurantTenantGuard
        Nest->>DB: Ejecución con aislamiento por tenant (restaurant_id)
        DB-->>Nest: Data
        Nest-->>Gateway: HTTP 200/201 Response
        Gateway-->>Cliente: HTTP 200/201 Response
    end
```

### Headers Contextuales Inyectados por el Gateway:
- `X-User-Id`: Identificador único (`UUIDv4`) del usuario autenticado en `USERS`.
- `X-User-Role`: Rol de sistema (`CUSTOMER`, `STAFF`, `SUPERADMIN`).
- `X-Restaurant-Id`: Identificador del restaurante activo sobre el cual se ejecuta la petición (extraído de la sesión de staff o claim de tenant).
- `X-Staff-Role`: Rol operativo específico dentro de dicho restaurante (`RESTAURANT_ADMIN`, `HOSTESS`, `WAITER`, `CASHIER`).
- `X-Request-Id`: UUID único de trazabilidad para *distributed tracing*.

---

## 4. Definiciones de Identidad, Gateway IdP Genérico y Orquestación de Usuarios

### 4.1. Separación de Roles: Gateway IdP vs. Backend de Dominio
1. **Roles en el API Gateway (Agnóstico a Aplicaciones):**
   - El Gateway actúa como un **Proveedor de Identidad Central (IdP)** para múltiples aplicaciones (`client_id: "reservasmanager"`).
   - El Gateway solo gestiona credenciales (`email`, `password_hash`, `salt`) y **únicamente conoce dos roles globales**:
     - `admin`: Administrador de infraestructura o plataforma central. Provisionado exclusivamente fuera de banda (seed / variable de entorno).
     - `user`: Cualquier usuario autenticable de cualquier aplicación cliente.
2. **Roles de Dominio en ReservasManager Backend:**
   - La plataforma ReservasManager es la **única dueña** de la lógica de autorización fina y de negocio:
     - `CUSTOMER`: Comensal estándar de la plataforma.
     - `STAFF`: Personal laboral en restaurantes, especializado en la tabla `restaurant_staff` (`RESTAURANT_ADMIN`, `HOSTESS`, `WAITER`, `CASHIER`).

### 4.2. Estrategia de Identificadores: Client-Generated UUID y Orden de Creación
Para evitar usuarios huérfanos y garantizar consistencia entre el Backend y el Gateway:
1. **El Backend genera el `UUIDv4`:** Cuando un usuario es creado (por auto-registro o por un administrador), el Backend de ReservasManager genera el `userId` en memoria previo a cualquier operación.
2. **Orden de Creación: Persistencia Local en PostgreSQL primero ➡️ Sincronización con Gateway:**
   - **Paso 1 (Persistencia Local en PostgreSQL):** El backend valida todas las reglas de negocio (unicidad, permisos de staff, etc.) e inserta al usuario en `users` (con `id = userId`) y `restaurant_staff` (si aplica).
   - **Paso 2 (Llamada al Gateway):** Con el registro creado localmente, el backend llama al Gateway genérico (`POST /auth/admin/users` o `/auth/register`) enviando `{ id: userId, email, password, client_id: "reservasmanager", role: "user" }`.
   - **Paso 3 (Éxito o Compensación Local Inmediata):**
     - Si el Gateway responde `201 Created`: El flujo concluye exitosamente y se devuelven los datos al cliente.
     - Si la llamada al Gateway falla (timeout de red, error 5xx o rechazo): El backend captura el error en su bloque `catch` y ejecuta de inmediato una **acción de compensación local**: `DELETE FROM users WHERE id = :userId` (revirtiendo por cascada o transacción cualquier asignación en `restaurant_staff`). Luego responde al cliente con error HTTP 502/503 (*"No fue posible sincronizar las credenciales con el servicio de autenticación. Intente nuevamente"*).
3. **Endpoint Administrativo de Contingencia en Gateway (`DELETE /auth/admin/users/:id`):**
   - Aunque el flujo estándar compensa en la base de datos local, el Gateway mantendrá implementado el endpoint `DELETE /auth/admin/users/:id` (protegido con `X-Gateway-Secret`) como herramienta administrativa de respaldo o derecho al olvido (GDPR).

### 4.3. Jerarquía y Restricciones Estrictas de Creación de Usuarios
1. **Auto-registro de Comensales (`CUSTOMER`):**
   - Público vía `/registro`.
   - **Unicidad:** Solo se permite una cuenta por correo electrónico (`409 Conflict` si ya existe).
   - **Reclamo de Historial de Invitados:** Al crearse el usuario, se ejecuta la transacción atómica:
     ```sql
     UPDATE guests 
     SET user_id = :userId 
     WHERE email = :email AND user_id IS NULL;
     ```
   - El rol asignado es estrictamente `CUSTOMER` (y `user` en el Gateway).
2. **Creación por Administrador de Restaurante (`RESTAURANT_ADMIN`):**
   - Solo puede crear personal para **su propio local** (`X-Restaurant-Id` del contexto).
   - Roles permitidos: `HOSTESS`, `WAITER`, `CASHIER`.
   - **Restricción Inquebrantable:** Queda terminantemente prohibido que un `RESTAURANT_ADMIN` cree otro `RESTAURANT_ADMIN` o intente crear un `SUPERADMIN` (`403 Forbidden`).
3. **Creación por `SUPERADMIN`:**
   - Puede crear personal y asignar administradores de restaurante (`RESTAURANT_ADMIN`) para cualquier restaurante del sistema.
4. **Blindaje contra Creación de Superadministradores por API:**
   - **Queda estrictamente prohibida la creación de usuarios con rol `SUPERADMIN` (o `admin` en el Gateway) mediante cualquier endpoint de la API del backend.**

---

## 5. Estrategia de Seguridad para Almacenamiento de Tokens en Frontend

1. **Cookies `HttpOnly` como Estándar Primario:**
   - La sesión/token devuelto por el Gateway se almacena en una cookie con las directivas:
     - `HttpOnly`: Impide que cualquier script de JavaScript acceda al token vía `document.cookie`.
     - `Secure`: Solo se transmite sobre HTTPS.
     - `SameSite=Lax` (o `Strict`): Protege contra CSRF.
2. **Integración con Next.js (App Router):**
   - Las cookies `HttpOnly` se leen tanto en el servidor (Server Components y `middleware.ts`) como en Route Handlers hacia el Gateway.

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
        Gateway["API Gateway (Único Servicio Expuesto a Internet)"]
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