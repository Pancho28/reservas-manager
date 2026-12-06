# Especificación de Dominio y Flujos de Negocio (`01-domain-and-flows.md`)
## Proyecto: ReservasManager

---

## 1. Marketplace y Descubrimiento Público
- **Búsqueda Geográfica:** Consulta pública agrupada por slugs de ciudades (`/api/v1/marketplace/cities/:slug/restaurants`).
- **Filtros Dinámicos:** Búsqueda por número de personas (*party size*), fecha (`reservation_date`), turno (*shift*) y franja horaria.
- **Cálculo de Disponibilidad de Slots:**
  - El sistema evalúa la configuración de turnos en `OPERATING_HOURS` para el `day_of_week` solicitado.
  - Genera intervalos de tiempo (slots) de 30 o 60 minutos entre `open_time` y `close_time`.
  - Para cada slot, calcula la suma de comensales de las reservas en estado `CONFIRMED` o `ATTENDED`.
  - Si la suma acumulada más el `party_size` solicitado supera `max_pax_per_slot`, el slot se marca como `UNAVAILABLE`.
  - Solo se devuelven al cliente los slots con capacidad neta disponible.

---

## 2. Flujo de Reserva Dual & Ciclo de Vida de Clientes

```mermaid
flowchart TD
    A[Comensal en Marketplace] --> B{¿Está autenticado?}
    B -- Sí --> C[Crea Reserva vinculada a USERS.id]
    B -- No --> D[Ingresa datos: Nombre, Email, Teléfono]
    D --> E[Busca o crea registro en GUESTS]
    E --> F[Crea Reserva vinculada a GUESTS.id]
    C --> G[Genera manage_token criptográfico UUIDv4 / nanoid]
    F --> G
    G --> H[Dispara correo de confirmación con URL /reservations/manage/:token]
    H --> I[Estado inicial: CONFIRMED o PENDING]
    
    subgraph Reclamo de Cuenta Post-Reserva (Vía API Gateway)
    J[Guest se registra en el API Gateway] --> K[Gateway autentica y valida credenciales]
    K --> L[Llamada con Headers Contextuales: X-User-Id, X-User-Email...]
    L --> M[NestJS sincroniza perfil en USERS (sin password)]
    M --> N[Actualiza GUESTS: SET user_id = USERS.id WHERE email = email AND user_id IS NULL]
    N --> O[Historial consolidado sin pérdida de auditoría ni borrado físico]
    end
```

### Reglas de Negocio del Flujo Dual:
1. **Comensales Registrados (`USERS`):**
   - Poseen cuenta activa en el API Gateway, historial visible en su panel personal y gestión de perfil.
   - La reserva se asocia directamente a `RESERVATIONS.user_id`. El campo `guest_id` permanece en `NULL`.
2. **Comensales Invitados (`GUESTS`):**
   - No requieren cuenta para reservar, reduciendo la fricción de conversión a cero.
   - Se crea o actualiza un registro en `GUESTS` por combinación de `email` y `phone`.
   - La reserva se asocia a `RESERVATIONS.guest_id` (`user_id = NULL`).
   - El sistema genera un `manage_token` único (alfanumérico de alta entropía, 32 caracteres / UUIDv4), expuesto mediante el enlace `[https://reservasmanager.com/reservas/gestionar/:manage_token](https://reservasmanager.com/reservas/gestionar/:manage_token)`.
   - Con este token, el invitado puede consultar los detalles de su reserva, cancelar o solicitar modificaciones dentro de los límites de tiempo configurados (ej. mínimo 2 horas antes del `start_time`).
3. **Mecanismo de Reclamo de Cuenta (*Account Claiming*):**
   - `GUESTS.user_id` es una clave foránea nullable hacia `USERS.id`.
   - Cuando un comensal que antes reservó como Guest se registra en el Gateway y accede a ReservasManager, el backend ejecuta una transacción atómica asociando su `user_id` del Gateway:
     ```sql
     UPDATE "guests"
     SET "user_id" = $gateway_user_id
     WHERE "email" = $authenticated_email AND "user_id" IS NULL;
     ```
   - **Regla Inmutable:** Queda terminantemente prohibido hacer `DELETE` en la tabla `GUESTS`. La asociación preserva la inmutabilidad de los registros históricos y permite consultar el valor de vida del cliente (*Customer Lifetime Value - CLV*) total tanto en reservas previas al registro como posteriores.

---

## 3. Panel de Hostess en Tablet PWA (Gestión Visual de Sala 2D)
- **Visualización por Zonas:** Filtro por `RESTAURANT_ZONES` (ej. "Terraza Exterior", "Salón Principal", "Barra VIP").
- **Matriz de Coordenadas 2D:**
  - Cada mesa (`TABLES`) posee coordenadas cartesianas relativas (`grid_x`, `grid_y`) de 0 a 1000 dentro del layout visual del restaurante.
  - La interfaz de Hostess renderiza un canvas interactivo/grid responsivo donde las mesas se posicionan según estas coordenadas.
- **Máquina de Estados de Mesas:**
  - `AVAILABLE`: Mesa libre, limpia y disponible para asignación inmediata (*walk-in* o reserva próxima).
  - `RESERVED`: Mesa asignada a una reserva que comienza en un umbral menor a 30 minutos.
  - `OCCUPIED`: Comensales físicamente sentados en la mesa.
  - `CLEANING`: Comensales se retiraron; mesa en proceso de higienización y recambio de mantelería antes de volver a `AVAILABLE`.
- **Transición de Estado de Reserva en Sala:**
  - Cuando los comensales llegan, la Hostess selecciona la reserva y ejecuta la acción "Sentar / Check-in":
    1. `RESERVATIONS.status` cambia a `'ATTENDED'`.
    2. `RESERVATIONS.attended_at` se estampa con `CURRENT_TIMESTAMP`.
    3. `TABLES.status` asociada cambia a `'OCCUPIED'`.
    4. Se dispara el evento de dominio `ReservationAttendedEvent`.

---

## 4. Control de Ritmo de Cocina (Kitchen Pacing Engine)
- Cada restaurante define su capacidad de procesamiento en cocina mediante `RESTAURANTS.max_pax_per_slot` (ej. 25 cubiertos cada 30 minutos).
- Las reservas ocupan slots discretos generados según `OPERATING_HOURS.slot_duration_minutes` (por defecto 90 minutos de estancia media por mesa, pero el *pacing* de entrada a cocina se audita por ventanas de 30 minutos).
- **Validación Atómica de Aforo:**
  Al intentar registrar una reserva para una fecha $D$ y hora $T$:
  $$\sum_{\text{reservas activas en }[T, T+30\text{m})} \text{party\_size} + \text{nuevo party\_size} \le \text{max\_pax\_per\_slot}$$
  Donde "reservas activas" comprende aquellas con `status IN ('PENDING', 'CONFIRMED', 'ATTENDED')`.

---

## 5. Bucle de Feedback Post-Visita (BullMQ Delayed Job)
1. **Disparo:** Cuando la Hostess marca la reserva con `status = 'ATTENDED'`, el servicio de reservas publica un job diferido en la cola de BullMQ:
   - **Queue Name:** `review-dispatch`
   - **Job Name:** `send-review-invitation`
   - **Delay:** `86_400_000` ms (exactamente 24 horas).
   - **Job Payload:** `{ reservationId: string, restaurantId: string, guestEmail: string, guestName: string }`
2. **Procesamiento:**
   - Transcurridas 24 horas, el Worker consume el trabajo.
   - Verifica que la reserva no haya sido modificada a `CANCELLED` o `NO_SHOW` por corrección posterior.
   - Envía un correo transaccional vía Resend/Nodemailer con un enlace directo a la encuesta de satisfacción: `[https://reservasmanager.com/resenas/evaluar/:reservation_id?token=:manage_token](https://reservasmanager.com/resenas/evaluar/:reservation_id?token=:manage_token)`.
3. **Calificación Multidimensional:**
   - El comensal evalúa de 1 a 5 estrellas:
     - `rating_food` (1 a 5)
     - `rating_ambiance` (1 a 5)
     - `rating_service` (1 a 5)
   - El backend calcula de manera determinista:
     $$\text{overall\_score} = \frac{\text{rating\_food} + \text{rating\_ambiance} + \text{rating\_service}}{3.0}$$
   - Se inserta el registro en `REVIEWS` con restricción de clave foránea única (`reservation_id` es `UNIQUE` para impedir duplicados).
   - Mediante una transacción, se recalculan y actualizan los valores cacheados en `RESTAURANTS`:
     - `total_reviews = total_reviews + 1`
     - `avg_rating = ((avg_rating * (total_reviews - 1)) + overall_score) / total_reviews`