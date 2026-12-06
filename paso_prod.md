# Guía Paso a Paso a Producción — `reservas-manager` (GitHub + Railway)

Este documento detalla el despliegue completo del monorepo `reservas-manager` respetando la topología oficial de **2 Proyectos en Railway** (`ARCHITECTURE.md`), red privada Zero-Trust detrás de `api-gateway-auth` y aislamiento de credenciales en el PostgreSQL compartido (**Par 2**).

---

## Fase 0 — Ajustes Previos de Compatibilidad Railway *(Completada)*

1. **Escucha Dual-Stack IPv6 en Backend (`apps/backend/src/main.ts`):**
   - Configurado `const host = process.env.HOST || '::'; await app.listen(port, host);` para aceptar tráfico privado sobre `*.railway.internal`.
2. **Puerto Dinámico en Frontend (`apps/frontend/package.json`):**
   - Configurado `"start": "next start -H 0.0.0.0"` para tomar automáticamente la variable `PORT` inyectada por Railway (`3000` en local).

---

## Fase 1 — Subir el Monorepo a GitHub (`main` y `dev`)

1. Crea un repositorio vacío en GitHub llamado **`reservas-manager`** (sin *README* ni *.gitignore*).
2. Desde `saas/reservas-manager`, ejecuta:

```powershell
cd reservas-manager

# 1. Inicializar repositorio en la rama main
git init -b main

# 2. Verificar que .env, PLAN.md, debug/* y node_modules NO aparezcan para commit
git status

# 3. Primer commit (Conventional Commits en español)
git add .
git commit -m "feat: versión inicial del monorepo reservas-manager"

# 4. Conectar con GitHub y publicar main
git remote add origin https://github.com/<TU_USUARIO>/reservas-manager.git
git push -u origin main

# 5. Crear y publicar rama dev (Git Flow)
git checkout -b dev
git push -u origin dev
```

---

## Fase 2 — Crear la Base de Datos Lógica en PostgreSQL Par 2 *(Completada)*

Desde la consola Linux (`root`) del servicio PostgreSQL del **Par 2 Compartido** (en el **Proyecto Railway 1**):

```bash
# Verificar bases existentes y confirmar que estamos en el Postgres del Par 2
psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -l

# Crear la base lógica exclusiva de reservas-manager
psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "CREATE DATABASE reservas_manager_db;"
```

---

## Fase 3 — Crear Usuario PostgreSQL de Mínimo Privilegio (Exclusivo para `reservas_manager_db`)

Al crear el usuario **antes** de levantar el backend, todas las tablas, secuencias y `ENUM`s que genere `prisma migrate deploy` nacerán directamente como propiedad (`OWNER`) de `reservas_app`, sin necesidad de reasignar objetos después ni tocar la cuenta `postgres`:

1. Desde la consola Linux (`root`) del **PostgreSQL Par 2**, crea el rol restringido (reemplaza `TU_CLAVE_SEGURA_RESERVAS` por una contraseña fuerte, evitando caracteres especiales de URL como `@`, `/` o `?`):

```bash
psql -U "$POSTGRES_USER" -d postgres -c "CREATE ROLE reservas_app WITH LOGIN PASSWORD 'TU_CLAVE_SEGURA_RESERVAS' NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION;"
```

2. Bloquea el acceso público y asigna a `reservas_app` como propietario exclusivo de `reservas_manager_db` y su esquema `public`:

```bash
psql -U "$POSTGRES_USER" -d reservas_manager_db -c "
REVOKE ALL ON DATABASE reservas_manager_db FROM PUBLIC;
ALTER DATABASE reservas_manager_db OWNER TO reservas_app;
GRANT CONNECT, TEMPORARY ON DATABASE reservas_manager_db TO reservas_app;
ALTER SCHEMA public OWNER TO reservas_app;
GRANT USAGE, CREATE ON SCHEMA public TO reservas_app;
"
```

3. Verifica rápidamente desde la misma consola que `reservas_app` puede conectarse a `reservas_manager_db`:

```bash
psql "postgresql://reservas_app:TU_CLAVE_SEGURA_RESERVAS@localhost:5432/reservas_manager_db" -c "SELECT current_user, current_database();"
```

---

## Fase 4 — Desplegar `reservas-backend` en **Proyecto Railway 1 (Core)**

1. En el **Proyecto Railway 1**, haz clic en **`+ New` ➔ `GitHub Repo`** y selecciona `reservas-manager` (rama `main`).
2. En **Settings**, renombra el servicio a **`reservas-backend`**.
3. En **Settings ➔ Networking**:
   - **No generes dominio público** (debe operar únicamente por red privada: `reservas-backend.railway.internal`).
4. En **Settings ➔ Source / Build / Deploy**:
   - **Root Directory:** vacío (`/`) *(necesario para acceder a `packages/shared` y `prisma/`)*.
   - **Build Command:**
     ```bash
     pnpm install --frozen-lockfile && pnpm db:generate && pnpm --filter @reservas/shared build && pnpm --filter @reservas/backend build
     ```
   - **Pre-Deploy Command:**
     ```bash
     npx prisma migrate deploy --schema=prisma/schema.prisma
     ```
   - **Start Command:**
     ```bash
     pnpm --filter @reservas/backend start:prod
     ```
5. En **Variables** de `reservas-backend`, configura ya directamente con `reservas_app`:
   ```env
   NODE_ENV=production
   PORT=4000
   API_PREFIX=api/v1

   DATABASE_CONNECTION_LIMIT=10
   DATABASE_POOL_TIMEOUT=15
   DATABASE_URL=postgresql://reservas_app:<TU_CLAVE_SEGURA_RESERVAS>@<HOST_PRIVADO_POSTGRES_PAR2>:5432/reservas_manager_db?schema=public&connection_limit=10&pool_timeout=15

   REDIS_URL=redis://:<PASSWORD_REDIS_PAR2>@<HOST_PRIVADO_REDIS_PAR2>:6379/0

   GATEWAY_URL=http://api-gateway-auth.railway.internal:8000
   GATEWAY_SECRET=<EL_MISMO_GATEWAY_SECRET_DE_API_GATEWAY_AUTH>
   INTERNAL_API_KEY=<GENERA_UNA_CLAVE_SECRETA_LARGA_UNICA_PARA_RESERVAS>
   GATEWAY_CLIENT_ID=reservasmanager

   APP_URL=https://pendiente-actualizar-en-fase-7
   NEXT_PUBLIC_APP_URL=https://pendiente-actualizar-en-fase-7

   MAIL_PROVIDER=resend
   RESEND_API_KEY=<TU_API_KEY_DE_RESEND>
   MAIL_FROM="ReservasManager <reservas@tudominio.com>"
   ```
6. Espera a que el deploy quede en verde (`prisma migrate deploy` creará todas las tablas directamente a nombre de `reservas_app`).

---

## Fase 5 — Registrar `"reservas"` en `api-gateway-auth` (**Proyecto Railway 1**)

1. Abre **`api-gateway-auth` ➔ Variables** en el **Proyecto Railway 1**.
2. Edita la variable JSON **`MICROSERVICES`** añadiendo el bloque `"reservas"` (conservando las entradas existentes):

```json
"reservas": {
  "url": "http://reservas-backend.railway.internal:4000",
  "api_key": "<LA_MISMA_INTERNAL_API_KEY_DE_RESERVAS_BACKEND>",
  "allowed_clients": ["reservasmanager", "reservas-web", "hostess-pwa"],
  "public_paths": [
    "/api/v1/marketplace",
    "/api/v1/auth/register",
    "POST /api/v1/reservations",
    "/api/v1/reservations/manage",
    "POST /api/v1/reviews",
    "GET /api/v1/restaurants$"
  ],
  "passthrough_headers": ["X-Restaurant-Id", "X-Timezone"],
  "cache_ttl_seconds": 0
}
```

---

## Fase 6 — Desplegar `reservas-frontend` en **Proyecto Railway 2 (Frontends)**

1. Entra al **Proyecto Railway 2** y haz clic en **`+ New` ➔ `GitHub Repo`** eligiendo **el mismo repositorio `reservas-manager`** (rama `main`).
2. Renombra el servicio a **`reservas-frontend`**.
3. En **Settings ➔ Networking**, pulsa **`Generate Domain`** y copia la URL HTTPS pública generada.
4. En **Variables** de `reservas-frontend`, carga estas variables **antes** del build final:
   ```env
   NODE_ENV=production
   PORT=3000

   GATEWAY_URL=https://<DOMINIO_PUBLICO_DE_TU_API_GATEWAY>.up.railway.app
   NEXT_PUBLIC_GATEWAY_URL=https://<DOMINIO_PUBLICO_DE_TU_API_GATEWAY>.up.railway.app

   GATEWAY_CLIENT_ID=reservasmanager
   NEXT_PUBLIC_APP_ENV=production
   NEXT_PUBLIC_DEFAULT_TIMEZONE=America/Caracas
   ```
5. En **Settings ➔ Source / Build / Deploy**:
   - **Root Directory:** vacío (`/`).
   - **Build Command:**
     ```bash
     pnpm install --frozen-lockfile && pnpm --filter @reservas/shared build && pnpm --filter @reservas/frontend build
     ```
   - **Start Command:**
     ```bash
     pnpm --filter @reservas/frontend start
     ```
   *(Si Railway corrió un primer build antes de cargar las variables del punto 4, haz clic en **Redeploy** para compilar `NEXT_PUBLIC_GATEWAY_URL`).*

---

## Fase 7 — Cierre Cruzado de Dominios y Verificación Final

1. Con el dominio HTTPS público de `reservas-frontend` (sin `/` final), vuelve al **Proyecto Railway 1**:
   - En **`reservas-backend` ➔ Variables**: actualiza `APP_URL` y `NEXT_PUBLIC_APP_URL` con `https://<DOMINIO_DE_RESERVAS_FRONTEND>`.
   - En **`api-gateway-auth` ➔ Variables**: incluye `https://<DOMINIO_DE_RESERVAS_FRONTEND>` en `CORS_ALLOWED_ORIGINS`.
2. Abre `https://<DOMINIO_DE_RESERVAS_FRONTEND>` en el navegador y comprueba:
   - Carga del catálogo público vía Gateway (`GET /reservas/api/v1/marketplace/...`).
   - Registro / Inicio de sesión y buscador temporal de reservas (`/reservas/buscar`).
