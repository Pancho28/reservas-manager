# Reglas del Paquete Compartido (packages/shared/AGENTS.md)
## Stack: TypeScript Puro + Zod

1. **Propósito:** Este paquete es la única fuente de verdad en código para `enums`, `interfaces`, `dtos` y esquemas `zod` compartidos entre `apps/backend` y `apps/frontend`.
2. **Cero Dependencias Pesadas:** Prohibido instalar dependencias de frameworks (NestJS, React, Prisma, MUI) en este paquete. Solo se permite TypeScript puro y `zod`.
3. **TDD:** Todo nuevo esquema de validación Zod debe incluir su archivo `.spec.ts` validando casos válidos, casos límite y mensajes de error en español (`pnpm --filter @reservas/shared test --silent`).