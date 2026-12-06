import { SetMetadata } from '@nestjs/common';
import { SystemRoleEnum } from '@reservas/shared';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: SystemRoleEnum[]) => SetMetadata(ROLES_KEY, roles);
