import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { SystemRoleEnum } from '@reservas/shared';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { IUserContext } from '../decorators/current-user.decorator';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<SystemRoleEnum[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const userContext: IUserContext | undefined = request.userContext;

    if (!userContext || !userContext.role) {
      throw new ForbiddenException('Acceso denegado: Contexto de usuario no disponible');
    }

    // SUPERADMIN tiene acceso irrestricto
    if (userContext.role === SystemRoleEnum.SUPERADMIN) {
      return true;
    }

    const hasRole = requiredRoles.includes(userContext.role);
    if (!hasRole) {
      throw new ForbiddenException(
        `Acceso denegado: Rol '${userContext.role}' no posee permisos para esta operación. Roles permitidos: [${requiredRoles.join(', ')}]`
      );
    }

    return true;
  }
}
