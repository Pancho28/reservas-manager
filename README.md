# ReservasManager 🍽️✨
> **Plataforma SaaS Multi-tenant de Reservas Gastronómicas, Gestión Visual de Sala (2D Hostess PWA) y Motor Inteligente de Pacing.**

[![Node.js Version](https://img.shields.io/badge/Node.js-v20%20LTS-green.svg)](https://nodejs.org/)
[![pnpm](https://img.shields.io/badge/Monorepo-pnpm%20v9-orange.svg)](https://pnpm.io/)
[![NestJS](https://img.shields.io/badge/Backend-NestJS%20Modular%20Monolith-red.svg)](https://nestjs.com/)
[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2014%2F15%20App%20Router-black.svg)](https://nextjs.org/)
[![MUI](https://img.shields.io/badge/UI-MUI%20v6-blue.svg)](https://mui.com/)
[![PostgreSQL](https://img.shields.io/badge/Database-PostgreSQL%2016-blue.svg)](https://www.postgresql.org/)
[![BullMQ](https://img.shields.io/badge/Queue-BullMQ%20%2B%20Redis%207-critical.svg)](https://docs.bullmq.io/)

---

## 1. Descripción Ejecutiva

**ReservasManager** es una solución tecnológica integral de grado empresarial diseñada para la industria gastronómica contemporánea. Resuelve de forma unificada los cuatro pilares críticos de la operación de restaurantes:
1. **Captación y Marketplace Público:** Landing optimizada para SEO y conversión donde los comensales descubren locales gastronómicos por ciudad (`CITIES`), verifican aforo en tiempo real y completan su reserva con o sin cuenta registrada (`GUESTS`), recibiendo un enlace seguro de autogestión vía token criptográfico (`manage_token`).
2. **Control Inteligente de Ritmo de Cocina (*Pacing Engine*):** Algoritmo predictivo que regula la asignación de reservas en bloques de 30 minutos según el aforo configurado (`max_pax_per_slot`) y los turnos operativos (`OPERATING_HOURS`), previniendo el colapso de cocina y garantizando altos estándares de servicio.
3. **Control Visual de Sala para Hostess (PWA Offline-Ready):** Interfaz para tablets en orientación horizontal (*landscape*) que visualiza el plano del restaurante en una cuadrícula bidimensional (`grid_x`, `grid_y`) organizada por zonas (`RESTAURANT_ZONES`), facilitando la asignación ágil de mesas y el control de estados en tiempo real (`AVAILABLE`, `RESERVED`, `OCCUPIED`, `CLEANING`).
4. **Bucle Automatizado de Fidelización y Reseñas:** Disparo automatizado de trabajos en diferido (delayed jobs a 24 horas vía BullMQ y Redis) tras el check-in del comensal (`ATTENDED`), recopilando métricas de satisfacción en tres dimensiones (Comida, Ambiente, Servicio) y recalculando dinámicamente el puntaje global del local.

---

## 2. Diagrama de Arquitectura del Sistema (Topología Cloud Railway)

```mermaid
flowchart TD
    subgraph RailwayFrontends ["Railway Proyecto 1: Clientes & Frontends Web"]
        WebPublica["Next.js App Router (Marketplace / Landing)"]
        TabletHostess["PWA Tablet Landscape (MUI v6 + Service Worker)"]
        MobileGuest["Gestor Móvil de Reserva (/manage/:token)"]
    end

    subgraph RailwayCore ["Railway Proyecto 2: Core Platform & Backends (Red Privada)"]
        subgraph Perimetro ["Perímetro Público"]
            Gateway["API Gateway (Autenticación, Permisología & Proxy Inverso)"]
        end

        subgraph BackendApp ["Backend Core: NestJS (Privado: http://reservas-backend.railway.internal:4000)"]
            AuthMod["Perimeter Guards (ContextHeader, Roles & Tenant Guards)"]
            UserMod["User Domain Profile & Account Claim"]
            MarketplaceMod["Marketplace & Discovery Module"]
            PacingMod["Pacing & Operating Hours Engine"]
            ResMod["Reservations & Guest Claim Module"]
            FloorMod["Floor Management 2D Engine"]
            ReviewMod["Reviews & Aggregations Module"]
        end

        subgraph AsyncPipeline ["Infraestructura Asíncrona & Datos (Privados)"]
            Postgres[("PostgreSQL 16 Multi-tenant")]
            RedisQueue[("Redis 7 BullMQ Queues")]
            Worker["BullMQ Worker (Delayed Jobs 24h)"]
            MailService["Servicio de Notificaciones (Resend / SMTP)"]
        end
    end

    WebPublica -->|HTTPS Público| Gateway
    TabletHostess -->|HTTPS Público| Gateway
    MobileGuest -->|HTTPS Público| Gateway

    Gateway -->|HTTP Interno .railway.internal (Blindado)| BackendApp

    BackendApp -->|Prisma Client| Postgres
    ResMod -->|Encola Delayed Job tras check-in| RedisQueue
    RedisQueue -->|Desencadena a las 24h| Worker
    Worker -->|Consulta Reserva| Postgres
    Worker -->|Dispara Email de Evaluación| MailService
    MailService -->|Solicitud de Reseña| MobileGuest
```

---

## 3. Requisitos Previos

Asegúrate de contar con las siguientes herramientas instaladas en tu entorno de desarrollo:
- **Node.js:** Versión `>= 20.10.0 LTS`.
- **pnpm:** Versión `>= 9.0.0` (gestor de paquetes oficial del monorepo).
- **Docker Desktop o Docker Engine:** Versión `>= 24.0.0`.
- **Docker Compose:** Versión `>= 2.20.0`.
- **Git:** Para control de versiones.

---

## 4. Variables de Entorno (`.env.example`)

Crea un archivo `.env` en la raíz del proyecto tomando como plantilla las siguientes variables de configuración:

```env
# ==============================================================================
# CONFIGURACIÓN GENERAL DEL ENTORNO
# ==============================================================================
NODE_ENV=development
PORT=4000
FRONTEND_PORT=3000
API_PREFIX=api/v1
APP_URL=http://localhost:3000
API_URL=http://localhost:4000

# ==============================================================================
# BASE DE DATOS (POSTGRESQL 16 - Puerto 5433 para no colisionar con Gateway)
# ==============================================================================
POSTGRES_USER=reservas_user
POSTGRES_PASSWORD=reservas_super_secret_password_2026
POSTGRES_DB=reservas_manager_db
POSTGRES_PORT=5433
DATABASE_CONNECTION_LIMIT=10
DATABASE_POOL_TIMEOUT=15
DATABASE_URL=postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@localhost:${POSTGRES_PORT}/${POSTGRES_DB}?schema=public&connection_limit=${DATABASE_CONNECTION_LIMIT}&pool_timeout=${DATABASE_POOL_TIMEOUT}

# ==============================================================================
# MENSAJERÍA Y COLAS (REDIS 7 + BULLMQ - Puerto 6380, índice /0 del Par 2)
# ==============================================================================
REDIS_HOST=localhost
REDIS_PORT=6380
REDIS_DB=0
REDIS_PASSWORD=redis_secure_password_2026
REDIS_URL=redis://:${REDIS_PASSWORD}@${REDIS_HOST}:${REDIS_PORT}/${REDIS_DB}

# ==============================================================================
# SEGURIDAD PERIMETRAL Y API GATEWAY (GO)
# ==============================================================================
GATEWAY_URL=http://localhost:8000
GATEWAY_INTERNAL_API_KEY=secret-key-reservas-123
GATEWAY_SECRET=super_gateway_m2m_admin_secret_2026
JWT_SECRET=super_jwt_secret_key_reservas_manager_production_grade_32_bytes
JWT_EXPIRATION_TIME=1h
JWT_REFRESH_SECRET=super_refresh_jwt_secret_key_reservas_manager_64_bytes
JWT_REFRESH_EXPIRATION_TIME=7d
JWT_AUDIENCE=reservas-manager-api
JWT_ISSUER=reservas-manager-gateway

# ==============================================================================
# PROVEEDOR DE CORREO TRANSACCIONAL (RESEND / NODEMAILER)
# ==============================================================================
MAIL_PROVIDER=resend # 'resend' o 'smtp'
RESEND_API_KEY=re_123456789_abcdefghijklmnopqrstuvwx
MAIL_FROM="ReservasManager <reservas@reservasmanager.com>"

# Configuración alternativa SMTP (para pruebas locales o MailHog)
SMTP_HOST=localhost
SMTP_PORT=1025
SMTP_USER=null
SMTP_PASS=null
SMTP_SECURE=false

# ==============================================================================
# PWA & CLIENTE FRONTEND (Todo tráfico apunta al API Gateway)
# ==============================================================================
NEXT_PUBLIC_GATEWAY_URL=http://localhost:8000
NEXT_PUBLIC_APP_ENV=development
NEXT_PUBLIC_DEFAULT_TIMEZONE=America/Caracas
```

---

## 5. Comandos de Inicialización Local

Sigue estos pasos ordenados para levantar el entorno completo de desarrollo:

### Paso 1: Clonar e Instalar Dependencias
```bash
# Clonar repositorio
git clone https://github.com/tu-usuario/reservas-manager.git
cd reservas-manager

# Copiar variables de entorno
cp .env.example .env

# Instalar dependencias del proyecto raíz y workspaces con pnpm
pnpm install
```

### Paso 2: Levantar Infraestructura Centralizada del Par 2 (`saas/docker-compose.yml`)
Inicia las instancias compartidas de PostgreSQL 16 (`:5433`, BD `reservas_manager_db`) y Redis 7 (`:6380`, índice `/0`) definidas en la raíz `saas/`:
```bash
docker compose -f ../docker-compose.yml up -d
```

Verifica que los contenedores estén activos y saludables:
```bash
docker compose -f ../docker-compose.yml ps
```

### Paso 3: Ejecutar Migraciones y Carga de Semillas (*Seeds*)
Genera el cliente ORM de Prisma y aplica las migraciones a la base de datos PostgreSQL:
```bash
# Generar cliente de Prisma
pnpm db:generate

# Correr migraciones SQL
pnpm db:migrate

# Cargar catálogo de ciudades, restaurantes y datos de prueba
pnpm db:seed
```

### Paso 4: Iniciar Servidores en Modo Desarrollo
Puedes iniciar ambos servicios en simultáneo gracias al script concurrente, o en terminales independientes:
```bash
# Ejecución concurrente (Frontend + Backend + Workers):
pnpm dev

# O en terminales individuales:
# Terminal 1 - Backend (NestJS):
pnpm dev:backend

# Terminal 2 - Frontend (Next.js App Router):
pnpm dev:frontend

# Terminal 3 - BullMQ Review Delayed Worker:
pnpm worker:dev
```

- **Marketplace & PWA Hostess:** `http://localhost:3000`
- **Backend API & Swagger Docs:** `http://localhost:4000/api/docs`

---

## 6. Estructura del Repositorio

El proyecto sigue una arquitectura monorepo organizada para Spec-Driven Development (SDD):

```text
reservas-manager/
├── .agents/
│   └── skills/                # Skills locales de Antigravity (sdd-spec-architect, tdd-backend-slice, tdd-frontend-slice)
├── apps/
│   ├── backend/               # Servidor NestJS (Modular Monolith)
│   │   ├── AGENTS.md          # Reglas específicas de Backend, Prisma y BullMQ
│   │   ├── src/
│   │   │   ├── modules/       # auth, users, marketplace, pacing-engine, reservations, floor-management, reviews, mail
│   │   │   ├── jobs/          # BullMQ Workers (Delayed review jobs)
│   │   │   ├── common/        # Exception filters, interceptors, DTOs
│   │   │   └── main.ts
│   │   ├── test/              # E2E Tests de Backend (Supertest)
│   │   └── package.json
│   └── frontend/              # Aplicación Web & PWA Next.js (App Router)
│       ├── AGENTS.md          # Reglas específicas de Next.js, MUI v6, React Query y PWA
│       ├── public/            # Manifest PWA, iconos y banners
│       ├── src/
│       │   ├── app/           # App Router ((auth), (marketplace), (booking), (hostess), (reviews))
│       │   ├── components/    # Componentes temados MUI v6 (Canvas 2D, Drawers)
│       │   ├── hooks/         # React Query custom hooks
│       │   ├── lib/           # Zod schemas, clientes API y theme tokens
│       │   └── providers/     # ThemeProvider, QueryClientProvider
│       └── package.json
├── packages/
│   └── shared/                # Contratos, interfaces, enums y esquemas Zod compartidos
│       ├── AGENTS.md          # Reglas del paquete compartido
│       ├── src/               # enums, interfaces, dtos, validations
│       └── package.json
├── specs/                     # Especificación Técnica Modularizada (SDD)
│   ├── 01-domain-and-flows.md
│   ├── 02-rbac-and-security.md
│   ├── 03-database-schema.md
│   ├── 04-api-contracts.md
│   └── 05-pwa-and-queues.md
├── prisma/
│   ├── schema.prisma          # Definición canónica de entidades y relaciones
│   ├── migrations/            # Historial de migraciones SQL
│   └── seeds/                 # Datos maestros de ciudades y configuración
├── debug/                     # Exclusivo para scripts temporales y análisis (ignorado en Git)
├── docker-compose.yml         # Postgres 16 + Redis 7
├── SPEC.md                    # Índice Maestro de la Especificación Técnica
├── AGENTS.md                  # Manual Operativo Global y Enrutador para Asistentes AI
├── TODO.md                    # Backlog activo y diagnóstico de sesiones
└── README.md                  # Guía principal del repositorio
```

---

## 7. Estrategia de Testing (TDD) y Scripts Disponibles

El proyecto implementa la pirámide de pruebas automatizadas bajo el flujo **Red ➔ Green ➔ Refactor**:

| Nivel | Herramienta | Enfoque |
| :--- | :--- | :--- |
| **Unit Testing** | Jest + RTL | Algoritmo de cálculo de aforo (`PacingEngine`), generadores de slots, componentes MUI y validadores Zod/DTOs. |
| **Integration Testing**| Supertest + Testcontainers | Integración entre controladores NestJS, transacciones en PostgreSQL y encolado en BullMQ. |
| **E2E Testing** | Playwright | Flujo completo de reserva de comensal y ciclo de check-in / cambio de mesa en el panel Hostess PWA. |

### Scripts Disponibles en `package.json`:
- `pnpm dev`: Levanta backend y frontend de manera concurrente.
- `pnpm build`: Compila TypeScript en backend y empaqueta bundle de producción en Next.js.
- `pnpm test`: Ejecuta todas las suites de pruebas unitarias del monorepo.
- `pnpm test:backend`: Ejecuta pruebas unitarias aisladas en `apps/backend`.
- `pnpm test:frontend`: Ejecuta pruebas unitarias aisladas en `apps/frontend`.
- `pnpm test:shared`: Ejecuta pruebas unitarias aisladas en `packages/shared`.
- `pnpm test:watch`: Ejecuta tests unitarios en modo observador.
- `pnpm test:e2e`: Ejecuta la suite de pruebas End-to-End.
- `pnpm lint`: Valida reglas de ESLint en todo el workspace.
- `pnpm format`: Formatea el código con Prettier.
- `pnpm db:studio`: Abre la interfaz gráfica Prisma Studio (`http://localhost:5555`).

---

## 8. Estándares de Código Limpio (Clean Code) y Convenciones de Ingeniería

Todo desarrollo dentro del monorepo debe cumplir de forma estricta con estas directrices durante la **Fase Refactor** del ciclo TDD:

1. **Principio DRY (*Don't Repeat Yourself*):**
   - Prohibida la duplicación de código. Si una validación, mapeo de DTO, filtro de consulta Prisma (`where: { restaurantId, isActive: true }`), lectura de cabeceras o fragmento visual de MUI se repite 2 o más veces, debe extraerse a una función pura, helper privado o sub-componente reutilizable.
2. **Simplicidad (*KISS*) y Funciones Pequeñas (*SRP*):**
   - Cada función, método de servicio o componente visual debe tener una única responsabilidad.
   - **Límite de tamaño:** Ninguna función o método debe superar las **40 líneas** de código.
3. **Early Returns (*Guard Clauses*):**
   - Prohibido anidar bloques `if/else` o `try/catch` a más de 2 niveles de profundidad. Validar siempre las condiciones de error o casos de borde al inicio de la función y retornar o lanzar la excepción temprano.
4. **Cero Sobre-ingeniería (*YAGNI*) y Tipado Estricto:**
   - Prohibido el uso de `any` en TypeScript (`"strict": true`).
   - En Backend (`NestJS`), evitar bloques `try/catch` redundantes en controladores delegando el formateo de errores al `HttpExceptionFilter` global.
   - En Frontend (`Next.js`), prohibido usar colores hexadecimales hardcodeados (`#...`) fuera de los tokens del tema de MUI v6, y delegar todo el manejo de estado asíncrono a custom hooks de `@tanstack/react-query`.

---
*ReservasManager © 2026 — Arquitectura de Software para Gastronomía de Alto Nivel.*