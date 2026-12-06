# Diseño de Endpoints REST & Contratos de Interfaz (`04-api-contracts.md`)
## Proyecto: ReservasManager

---

## 1. Módulo de Usuarios, Autenticación & Gestión de Staff (`/users`, `/auth`)

### `POST /api/v1/auth/register`
- **Acceso:** Público (Auto-registro de comensales).
- **Descripción:** Registra un nuevo comensal. Valida unicidad de correo, genera `UUIDv4`, registra la credencial en el Gateway como `user` y crea la proyección local en `USERS` como `CUSTOMER`, ejecutando el reclamo atómico de reservas previas (`GUESTS`).
- **Request Body:**
  ```json
  {
    "fullName": "Carlos Mendoza",
    "email": "carlos.mendoza@example.com",
    "phone": "+584121234567",
    "password": "Password123!"
  }
  ```
- **Response 201 Created:**
  ```json
  {
    "id": "b3e0c0a9-2d1f-4b08-9df2-123456789abc",
    "email": "carlos.mendoza@example.com",
    "fullName": "Carlos Mendoza",
    "systemRole": "CUSTOMER",
    "claimedReservationsCount": 2,
    "createdAt": "2026-10-19T22:30:00.000Z"
  }
  ```
- **Errores:**
  - `409 Conflict` (`code: "EMAIL_ALREADY_EXISTS"`): Si el correo electrónico ya se encuentra registrado (`"Este correo electrónico ya se encuentra registrado. Por favor utiliza otro correo."`).
  - `400 Bad Request`: Si la contraseña o formato de datos no cumple con el esquema Zod.

### `POST /api/v1/users/staff`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id: <uuid>`, `X-User-Role: user`, `X-Restaurant-Id: <uuid>`
- **Acceso:** Solo `RESTAURANT_ADMIN` (verificado en BD contra `restaurant_staff` para ese `X-Restaurant-Id`).
- **Descripción:** Crea un nuevo empleado subordinado para el restaurante activo. Valida que el rol solicitado pertenezca a `HOSTESS`, `WAITER` o `CASHIER`. Genera `UUIDv4`, registra la credencial en el Gateway como `user` y persiste en `USERS` (`systemRole: STAFF`) y `RESTAURANT_STAFF`.
- **Restricción de Negocio:** Si se intenta asignar `RESTAURANT_ADMIN` o `SUPERADMIN`, responde con `403 Forbidden`. Si el correo electrónico ya se encuentra registrado en la plataforma, responde con `409 Conflict` (`code: "EMAIL_ALREADY_EXISTS"`).
- **Request Body:**
  ```json
  {
    "fullName": "Sofía Martínez",
    "email": "sofia.hostess@trattoria.com",
    "phone": "+584129876543",
    "staffRole": "HOSTESS",
    "tempPassword": "TempPassword2026!"
  }
  ```
- **Response 201 Created:**
  ```json
  {
    "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
    "email": "sofia.hostess@trattoria.com",
    "fullName": "Sofía Martínez",
    "systemRole": "STAFF",
    "staffAssignment": {
      "restaurantId": "c1f7a290-75d1-4cb3-91ea-02a83e020001",
      "staffRole": "HOSTESS",
      "isActive": true
    }
  }
  ```

### `POST /api/v1/users/admin`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id: <uuid>`, `X-User-Role: admin` (Mapeado a `SUPERADMIN`)
- **Acceso:** Exclusivo `SUPERADMIN`.
- **Descripción:** Permite a la plataforma central crear administradores de restaurantes (`RESTAURANT_ADMIN`) o personal asignado a cualquier local.
- **Blindaje:** No permite crear otros `SUPERADMIN`.
- **Request Body:**
  ```json
  {
    "fullName": "Gerardo Blanco",
    "email": "gerardo.admin@trattoria.com",
    "phone": "+584141112233",
    "restaurantId": "c1f7a290-75d1-4cb3-91ea-02a83e020001",
    "staffRole": "RESTAURANT_ADMIN",
    "tempPassword": "AdminSecurePassword2026!"
  }
  ```
- **Response 201 Created:** `{ "id": "uuid...", "email": "gerardo.admin@trattoria.com", "staffRole": "RESTAURANT_ADMIN" }`
- **Errores:**
  - `409 Conflict` (`code: "EMAIL_ALREADY_EXISTS"`): Si el correo electrónico ya se encuentra registrado en la plataforma.
  - `403 Forbidden`: Si se intenta crear un `SUPERADMIN` o un rol de personal sin especificar `restaurantId`.

### `GET /api/v1/users`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id: <uuid>`, `X-User-Role: admin | user`, `X-Restaurant-Id: <uuid>` (requerido si es `RESTAURANT_ADMIN`)
- **Acceso:** `SUPERADMIN` o `RESTAURANT_ADMIN` (validado en `restaurant_staff`).
- **Descripción:**
  - Si quien consulta es `RESTAURANT_ADMIN`: Retorna únicamente la lista de personal activo/inactivo asignado a su propio restaurante.
  - Si quien consulta es `SUPERADMIN` (`X-User-Role: admin`): Retorna lista global con paginación y filtros por rol o restaurante (excluyendo al propio Superadmin consultante).
- **Response 200 OK:**
  ```json
  {
    "data": [
      {
        "id": "f47ac10b-58cc-4372-a567-0e02b2c3d479",
        "email": "sofia.hostess@trattoria.com",
        "fullName": "Sofía Martínez",
        "systemRole": "STAFF",
        "staffRole": "HOSTESS",
        "isActive": true
      }
    ],
    "total": 1
  }
  ```

### `PATCH /api/v1/users/:id/status`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id: <uuid>`, `X-User-Role: admin | user`, `X-Restaurant-Id: <uuid>` (si aplica)
- **Acceso:** `SUPERADMIN` o `RESTAURANT_ADMIN` del local correspondiente.
- **Descripción:** Activa o desactiva la asignación laboral de un usuario en `restaurant_staff`.
- **Request Body:** `{ "isActive": false }`
- **Response 200 OK:** `{ "id": "assignment-uuid", "isActive": false }`

### `GET /api/v1/users/me`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id: <uuid>`, `X-User-Role: admin | user`
- **Descripción:** Retorna el perfil de dominio del usuario autenticado, sus asignaciones en restaurantes (`RESTAURANT_STAFF`) y su historial consolidado.
- **Response 200 OK:**
  ```json
  {
    "id": "b3e0c0a9-2d1f-4b08-9df2-123456789abc",
    "email": "carlos.mendoza@example.com",
    "fullName": "Carlos Mendoza",
    "phone": "+584121234567",
    "systemRole": "CUSTOMER",
    "staffAssignments": []
  }
  ```

### `POST /api/v1/users/sync`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id: <uuid>`, `X-User-Role: admin | user`
- **Descripción:** Endpoint idempotente invocado tras el login en el Gateway para asegurar la proyección local en `USERS` y ejecutar el reclamo automático de reservas históricas en `GUESTS`.
- **Request Body:**
  ```json
  {
    "email": "carlos.mendoza@example.com",
    "fullName": "Carlos Mendoza",
    "phone": "+584121234567"
  }
  ```
- **Response 200 OK:**
  ```json
  {
    "id": "b3e0c0a9-2d1f-4b08-9df2-123456789abc",
    "email": "carlos.mendoza@example.com",
    "claimedGuestsCount": 2,
    "syncedAt": "2026-10-18T00:30:00.000Z"
  }
  ```

---

## 2. Módulo `/marketplace`

### `GET /api/v1/marketplace/cities`
- **Descripción:** Obtiene la lista de ciudades activas con total de restaurantes asociados.
- **Response 200 OK:**
  ```json
  [
    {
      "id": "c1f7a290-75d1-4cb3-91ea-02a83e020001",
      "name": "Caracas",
      "slug": "caracas",
      "country": "Venezuela",
      "timezone": "America/Caracas",
      "restaurantCount": 42
    }
  ]
  ```

### `GET /api/v1/marketplace/restaurants`
- **Query Params:** `citySlug=caracas&search=trattoria&page=1&limit=12`
- **Response 200 OK:**
  ```json
  {
    "data": [
      {
        "id": "f5e9d381-8b01-441f-a2e1-4c5b6a789012",
        "name": "La Trattoria Bella Vista",
        "slug": "la-trattoria-bella-vista",
        "address": "Av. Principal de Las Mercedes, Caracas",
        "bannerUrl": "https://cdn.reservasmanager.com/banners/bella-vista.webp",
        "avgRating": 4.85,
        "totalReviews": 128
      }
    ],
    "meta": { "total": 1, "page": 1, "limit": 12, "totalPages": 1 }
  }
  ```

### `GET /api/v1/marketplace/restaurants/:slug`
- **Acceso:** Público (`Guest` y `CUSTOMER`).
- **Descripción:** Obtiene el detalle público de un restaurante activo por su `slug` único, incluyendo ciudad, horarios de operación (`OPERATING_HOURS`) y zonas (`RESTAURANT_ZONES`). Responde con `404 Not Found` si no existe o está inactivo.

### `GET /api/v1/cities/admin`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id`, `X-User-Role: admin`
- **Acceso:** Exclusivo `SUPERADMIN`.
- **Descripción:** Obtiene la lista completa de ciudades (activas e inactivas) con su conteo total de restaurantes asociados.
- **Response 200 OK:** Lista de ciudades con `restaurantCount`.

### `POST /api/v1/cities`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id`, `X-User-Role: admin`
- **Acceso:** Exclusivo `SUPERADMIN`.
- **Request Body:** `{ "name": "Maracaibo", "slug": "maracaibo", "country": "Venezuela", "timezone": "America/Caracas" }`
- **Response 201 Created:** Objeto Ciudad creado.
- **Errores:** `409 Conflict` (`code: "SLUG_ALREADY_EXISTS"`).

### `PATCH /api/v1/cities/:id`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id`, `X-User-Role: admin`
- **Acceso:** Exclusivo `SUPERADMIN`.
- **Request Body:** Campos a modificar (`name`, `slug`, `country`, `timezone`, `isActive`).

### `GET /api/v1/restaurants/admin`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id`, `X-User-Role: admin`
- **Acceso:** Exclusivo `SUPERADMIN`.
- **Query Params:** `cityId`, `search`, `page`, `limit`
- **Response 200 OK:** Lista paginada con locales activos e inactivos.

### `POST /api/v1/restaurants`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id`, `X-User-Role: admin`
- **Acceso:** Exclusivo `SUPERADMIN`.
- **Request Body:** `{ "cityId": "uuid", "name": "Bistró Altamira", "slug": "bistro-altamira", "description": "...", "address": "...", "bannerUrl": "...", "maxPaxPerSlot": 20 }`
- **Response 201 Created:** Objeto Restaurante creado.
- **Errores:** `409 Conflict` (`code: "SLUG_ALREADY_EXISTS"`), `404 Not Found` (si `cityId` no existe).

### `PATCH /api/v1/restaurants/:id`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id`, `X-User-Role: admin`
- **Acceso:** Exclusivo `SUPERADMIN`.
- **Request Body:** Campos a modificar (`cityId`, `name`, `slug`, `description`, `address`, `bannerUrl`, `maxPaxPerSlot`, `isActive`).

### `GET /api/v1/marketplace/restaurants/:slug/availability`
- **Query Params:** `date=2026-10-25&partySize=4`
- **Descripción:** Evalúa el aforo `max_pax_per_slot` y horarios en `OPERATING_HOURS`.
- **Response 200 OK:**
  ```json
  {
    "restaurantId": "f5e9d381-8b01-441f-a2e1-4c5b6a789012",
    "date": "2026-10-25",
    "partySize": 4,
    "shifts": [
      {
        "shiftName": "Almuerzo",
        "slots": [
          { "time": "12:00:00", "available": true, "remainingPax": 14 },
          { "time": "12:30:00", "available": true, "remainingPax": 8 },
          { "time": "13:00:00", "available": false, "remainingPax": 2 }
        ]
      },
      {
        "shiftName": "Cena",
        "slots": [
          { "time": "19:00:00", "available": true, "remainingPax": 20 },
          { "time": "19:30:00", "available": true, "remainingPax": 12 }
        ]
      }
    ]
  }
  ```

---

## 3. Módulo `/reservations`

### `POST /api/v1/reservations`
- **Headers:** `X-Internal-Api-Key` + `X-User-Id` *(Opcional: Si no viene `X-User-Id`, se procesa como reserva de Guest)*
- **Request Body (Guest):**
  ```json
  {
    "restaurantId": "f5e9d381-8b01-441f-a2e1-4c5b6a789012",
    "partySize": 4,
    "reservationDate": "2026-10-25",
    "startTime": "19:30:00",
    "specialRequests": "Mesa tranquila, aniversario de bodas",
    "guest": {
      "fullName": "Mariana Gómez",
      "email": "mariana.gomez@example.com",
      "phone": "+584149876543"
    }
  }
  ```
- **Response 201 Created:**
  ```json
  {
    "id": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "status": "CONFIRMED",
    "manageToken": "tok_live_7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c",
    "manageUrl": "https://reservasmanager.com/reservas/gestionar/tok_live_7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c",
    "reservationDate": "2026-10-25",
    "startTime": "19:30:00",
    "endTime": "21:00:00",
    "partySize": 4
  }
  ```

### `GET /api/v1/reservations/manage/:token`
- **Descripción:** Consulta pública protegida por token criptográfico para cancelación/consulta por parte del comensal.
- **Response 200 OK:**
  ```json
  {
    "id": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "restaurant": {
      "name": "La Trattoria Bella Vista",
      "address": "Av. Principal de Las Mercedes, Caracas"
    },
    "partySize": 4,
    "reservationDate": "2026-10-25",
    "startTime": "19:30:00",
    "endTime": "21:00:00",
    "status": "CONFIRMED",
    "canCancel": true
  }
  ```

### `PATCH /api/v1/reservations/manage/:token/cancel`
- **Request Body:** `{ "cancellationReason": "Imprevisto laboral" }`
- **Response 200 OK:**
  ```json
  {
    "id": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "status": "CANCELLED",
    "updatedAt": "2026-10-24T18:00:00.000Z"
  }
  ```

### `POST /api/v1/reservations/manage/lookup`
- **Acceso:** Público (cubierto por `/api/v1/reservations/manage` en `public_paths` del Gateway).
- **Descripción:** Busca reservas temporales de invitados (`userId = null`) por correo electrónico. Si el correo ya pertenece a una cuenta registrada en `USERS`, no expone reservas y retorna `requiresLogin: true` para redirigir al inicio de sesión.
- **Request Body:** `{ "email": "invitado@example.com" }`
- **Response 200 OK:**
  ```json
  {
    "requiresLogin": false,
    "reservations": []
  }
  ```

---

## 4. Módulo `/floor-management` (Panel Hostess Tablet)

### `GET /api/v1/floor-management/layout`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id`, `X-User-Role`, `X-Restaurant-Id` (El `RestaurantTenantGuard` verifica en BD que el usuario tenga `staff_role IN ('HOSTESS', 'WAITER', 'RESTAURANT_ADMIN')` para ese `X-Restaurant-Id`).
- **Response 200 OK:**
  ```json
  {
    "zones": [
      {
        "id": "z1-uuid",
        "name": "Terraza Exterior",
        "displayOrder": 1,
        "tables": [
          {
            "id": "t1-uuid",
            "identifier": "T1",
            "capacity": 4,
            "gridX": 120,
            "gridY": 240,
            "status": "OCCUPIED",
            "currentReservation": {
              "id": "res-uuid",
              "partySize": 4,
              "customerName": "Mariana Gómez",
              "startTime": "19:30:00"
            }
          },
          {
            "id": "t2-uuid",
            "identifier": "T2",
            "capacity": 2,
            "gridX": 300,
            "gridY": 240,
            "status": "AVAILABLE",
            "currentReservation": null
          }
        ]
      }
    ]
  }
  ```

### `PATCH /api/v1/floor-management/tables/:id/status`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id`, `X-User-Role`, `X-Restaurant-Id` (Validado en BD como `HOSTESS` o `RESTAURANT_ADMIN`).
- **Request Body:** `{ "status": "CLEANING" }`
- **Response 200 OK:** `{ "id": "t1-uuid", "status": "CLEANING" }`

### `PATCH /api/v1/floor-management/reservations/:id/check-in`
- **Headers Requeridos:** `X-Internal-Api-Key`, `X-User-Id`, `X-User-Role`, `X-Restaurant-Id` (Validado en BD como `HOSTESS` o `RESTAURANT_ADMIN`).
- **Descripción:** La Hostess marca al comensal como sentado.
- **Acciones:**
  1. `RESERVATIONS.status = 'ATTENDED'`
  2. `RESERVATIONS.attended_at = NOW()`
  3. Encola Delayed Job en BullMQ (`review-dispatch` a 24 horas).
- **Response 200 OK:**
  ```json
  {
    "reservationId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "status": "ATTENDED",
    "attendedAt": "2026-10-25T19:35:12.000Z",
    "reviewJobScheduled": true
  }
  ```

---

## 5. Módulo `/reviews`

### `POST /api/v1/reviews`
- **Request Body:**
  ```json
  {
    "reservationId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "manageToken": "tok_live_7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c",
    "ratingFood": 5,
    "ratingAmbiance": 4,
    "ratingService": 5,
    "comment": "La pasta al tartufo fue extraordinaria y la atención de la Hostess impecable."
  }
  ```
- **Response 201 Created:**
  ```json
  {
    "id": "rev-uuid-9988",
    "overallScore": 4.67,
    "createdAt": "2026-10-26T19:40:00.000Z"
  }
  ```