import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { SystemRoleEnum } from '@reservas/shared';
import { IUserContext } from '../decorators/current-user.decorator';
import { PrismaService } from '../../../prisma/prisma.service';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validateUuidHeader(value: string | undefined, headerName: string): void {
  if (value && !UUID_REGEX.test(value)) {
    throw new UnauthorizedException(
      `Acceso no autorizado: El identificador '${headerName}' (${value}) debe ser un UUID válido`
    );
  }
}

@Injectable()
export class ContextHeaderGuard implements CanActivate {
  constructor(@Optional() private readonly prisma?: PrismaService) {}

  private validateInternalApiKey(headers: Record<string, unknown>): void {
    const configuredApiKey = process.env.INTERNAL_API_KEY;
    if (!configuredApiKey) return;

    const incomingApiKey = headers['x-internal-api-key'] as string | undefined;
    if (!incomingApiKey || incomingApiKey !== configuredApiKey) {
      throw new UnauthorizedException(
        'Acceso no autorizado: Clave de API interna no suministrada o inválida'
      );
    }
  }

  private async resolveSystemRole(rawUserRole: string, userId: string): Promise<SystemRoleEnum> {
    const normalizedRole = rawUserRole.trim().toLowerCase();
    if (normalizedRole === 'admin' || normalizedRole === 'superadmin') {
      return SystemRoleEnum.SUPERADMIN;
    }

    if (normalizedRole === 'user') {
      if (!this.prisma) return SystemRoleEnum.CUSTOMER;
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          systemRole: true,
          isActive: true,
          staffAssignments: { where: { isActive: true }, select: { id: true } },
        },
      });
      const isInactiveStaff =
        user?.systemRole === SystemRoleEnum.STAFF && user.staffAssignments.length === 0;
      if (user && (user.isActive === false || isInactiveStaff)) {
        throw new ForbiddenException('Tu cuenta se encuentra inactiva. Contacta al administrador.');
      }
      return (user?.systemRole as SystemRoleEnum) || SystemRoleEnum.CUSTOMER;
    }

    const upperRole = rawUserRole.toUpperCase() as SystemRoleEnum;
    if (Object.values(SystemRoleEnum).includes(upperRole)) {
      return upperRole;
    }

    throw new UnauthorizedException(`Rol de usuario '${rawUserRole}' no reconocido en el sistema`);
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    this.validateInternalApiKey(request.headers);

    const userId = request.headers['x-user-id'] as string | undefined;
    const rawUserRole = request.headers['x-user-role'] as string | undefined;
    const restaurantId = request.headers['x-restaurant-id'] as string | undefined;

    if (!userId || !rawUserRole) {
      throw new UnauthorizedException(
        'Acceso no autorizado: Headers de contexto perimetral (X-User-Id, X-User-Role) no suministrados por el API Gateway'
      );
    }

    validateUuidHeader(userId, 'X-User-Id');
    validateUuidHeader(restaurantId, 'X-Restaurant-Id');

    const systemRole = await this.resolveSystemRole(rawUserRole, userId);
    const userContext: IUserContext = {
      userId,
      role: systemRole,
      restaurantId: restaurantId || undefined,
      staffRole: undefined,
      requestId: (request.headers['x-request-id'] as string | undefined) || undefined,
    };

    request.userContext = userContext;
    request.user = userContext;
    return true;
  }
}
