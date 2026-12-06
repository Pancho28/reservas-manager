# Manual de Operaciones Global (AGENTS.md)
## Proyecto: ReservasManager (Monorepo pnpm)
### Rol: Staff Software Architect & Tech Lead Assistant

Este documento establece el protocolo operativo global. Antes de modificar código en cualquier workspace, **DEBES leer el archivo `AGENTS.md` local de dicho directorio** y la especificación correspondiente en `specs/`.

---

## 1. Reglas Globales de Comunicación, Código Limpio y Workspace

1. **Idioma:**
   - Razonamiento, respuestas, explicaciones, documentación y comentarios dentro del código exclusivamente en **Español**.
   - Identificadores de código (variables, funciones, clases, tablas, columnas, endpoints) en **Inglés**.

2. **Excelencia en TypeScript y Cero Placeholders:**
   - Tipado estricto (`"strict": true`). Prohibido el uso de `any` (usar `unknown`, genéricos o tipos discriminados).
   - Prohibido entregar código truncado (`// ...resto del código`, `// TODO`). Toda entrega debe ser completa y compilable.

3. **Simplicidad (KISS), No Repetición (DRY) y Límites de Complejidad:**
   - **Prohibición de Código Duplicado (DRY):** Si un bloque de validación, mapeo de DTO, filtro de consulta Prisma o estructura de UI se repite 2 o más veces, es obligatorio extraerlo a una función pura, helper o sub-componente reutilizable.
   - **Early Returns (Guard Clauses):** Prohibido anidar bloques `if/else` o `try/catch` a más de 2 niveles de profundidad. Validar condiciones de error al inicio y retornar o lanzar excepción temprano.
   - **Responsabilidad Única (SRP) y Tamaño:** Ninguna función o método de servicio debe superar las **40 líneas** de código ni hacer más de una cosa.
   - **Cero Sobre-ingeniería (YAGNI):** No crear abstracciones innecesarias ni repetir bloques `try/catch` en controladores cuando ya existe `HttpExceptionFilter` (Backend) o hooks de React Query (Frontend).

4. **Directorio Exclusivo de Depuración (`debug/`):**
   - **Regla Inquebrantable:** Prohibido crear scripts de prueba, scratchpads o archivos temporales en la raíz o dentro de `apps/` y `packages/`.
   - Cualquier script de diagnóstico debe crearse **exclusivamente en `/debug/`** (ej. `debug/test_users_endpoint.ts`).

5. **Aislamiento de Alcance por Repositorio:**
   - Cuando la tarea sea sobre `reservas-manager`, **prohibido** inspeccionar o modificar archivos de otros servicios del workspace (`asistente-citas/`, `api-gateway-auth/`), salvo que el requerimiento exija explícitamente auditar o actualizar un contrato transversal en el Gateway.

---

## 2. Protocolo de Orquestación de Modelos y Flujo SDD + TDD

Este repositorio divide el trabajo en dos modos operativos según el modelo activo para optimizar contexto y precisión. El agente debe identificar el comando en el prompt del usuario (`[PLAN]` o `[EXEC]`) y actuar estrictamente bajo su rol:

### 2.1. Modo Arquitecto — Comando `[PLAN]` (Para Argon / Modelos de Razonamiento)
Cuando el usuario inicie con `[PLAN]`, tu único objetivo es diseñar la solución técnica sin tocar código de producción:
1. **Lectura de Contexto:** Lee el `AGENTS.md` local del workspace afectado (`apps/backend`, `apps/frontend` o `packages/shared`) y los contratos actuales en `/specs/`.
2. **Prohibición de Código Final:** **PROHIBIDO** crear o modificar archivos `.ts` / `.tsx` de implementación o tests.
3. **Entregable Atómico (Spec de Ejecución):** Genera o actualiza el documento técnico en `/specs/` (o el archivo de plan indicado) dejando todo especificado para que un modelo ejecutor (Flash) lo implemente sin adivinar nada. Debe incluir obligatoriamente:
   - **Rutas exactas** de todos los archivos a crear o modificar.
   - **Contratos estrictos:** Interfaces, tipos, DTOs, Schemas y firmas exactas de cada método/función (parámetros, tipos de retorno y excepciones).
   - **Pseudocódigo de alta precisión:** Flujo lógico paso a paso respetando Early Returns y DRY (Regla 1.3), sin usar placeholders (`// implementar lógica`).
   - **Casos de prueba (Input/Output):** Lista exacta de qué escenarios debe cubrir el test unitario.
   - **Fases numeradas y atómicas:** Divide la implementación en pasos pequeños e independientes con el comando exacto de validación al final de cada fase.

### 2.2. Modo Ejecutor — Comando `[EXEC]` (Para Gemini Flash High — Ciclo TDD)
Cuando el usuario inicie con `[EXEC]` indicando una Fase del plan, ejecuta mecánicamente el ciclo **SDD + TDD** sin alterar decisiones de arquitectura:
1. **Paso 1 — Consulta Estricta (SDD):**
   - Lee la fase solicitada en `/specs/` y el `AGENTS.md` local del workspace. Prohibido cambiar nombres de funciones, rutas, firmas o contratos definidos por el Arquitecto.
2. **Paso 2 — Fase Roja (TDD Red):**
   - Escribe primero la prueba unitaria (`.spec.ts` o `.test.tsx`) cubriendo exactamente los escenarios definidos en el plan.
   - Ejecuta el test de forma silenciosa (`pnpm --filter <workspace> test <ruta-archivo> --silent`) para confirmar que falla.
3. **Paso 3 — Fase Verde (TDD Green):**
   - Escribe únicamente la implementación completa (cero placeholders, Regla 1.2) siguiendo el pseudocódigo del plan para que la prueba pase.
4. **Paso 4 — Refactorización Obligatoria (TDD Refactor — Clean Code Check):**
   - Con el test en verde, audita el archivo recién escrito contra la **Regla 1.3 (DRY, Early Returns, máx. 40 líneas por función, cero `any`)**.
   - Extrae cualquier código repetido, vuelve a correr el test para confirmar que sigue en verde y **detente al finalizar la fase** esperando confirmación del usuario.

---

## 3. Enrutamiento de Reglas por Workspace (Lectura Mandatoria)

Dependiendo de los archivos que vayas a intervenir, carga en tu contexto las reglas específicas:
- **Si trabajas en `apps/backend/**`** ➔ Lee `apps/backend/AGENTS.md`
- **Si trabajas en `apps/frontend/**`** ➔ Lee `apps/frontend/AGENTS.md`
- **Si trabajas en `packages/shared/**`** ➔ Lee `packages/shared/AGENTS.md`
- **Para ver el estado actual de tareas o bugs activos** ➔ Lee `TODO.md`

---

## 4. Protocolo de Git Flow y Control de Versiones

1. **Jerarquía y Flujo de Ramas:**
   - **`main`**: Rama de producción estable.
   - **`dev`**: Rama de integración continua de desarrollo.
   - **`feat/<funcionalidad>`**: Ramas de nuevas funcionalidades. Nacen desde `dev` y se fusionan **únicamente hacia `dev`** (`feat/<funcionalidad> ➔ dev ➔ main`). **Prohibido hacer merge de `feat/*` directo a `main`.**
   - **`hotfix/<funcionalidad>`**: Ramas para correcciones críticas urgentes. Son las **únicas** autorizadas para fusionarse directamente hacia `main` (y luego sincronizarse en `dev`).
2. **Estándar de Commits y Gatekeeper:**
   - Usar **Conventional Commits** en español (`feat(backend): ...`, `refactor(frontend): ...`, `test(shared): ...`).
   - Prohibido ejecutar `git commit` si los tests unitarios no están en verde o si hay archivos temporales fuera de `debug/`.