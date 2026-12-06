import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { SystemRoleEnum, StaffRoleEnum } from '@reservas/shared';
import { IUserContext } from '../decorators/current-user.decorator';
import { PrismaService } from '../../../prisma/prisma.service';

function extractTargetRestaurantId(request: {
  headers: Record<string, unknown>;
  params?: Record<string, string>;
  query?: Record<string, string>;
  body?: Record<string, string>;
}): string | undefined {
  return (
    (request.headers['x-restaurant-id'] as string | undefined) ||
    request.params?.restaurantId ||
    request.params?.id ||
    request.query?.restaurantId ||
    request.body?.restaurantId
  );
}

@Injectable()
export class RestaurantTenantGuard implements CanActivate {
  constructor(@Optional() private readonly prisma?: PrismaService) {}

  private async verifyStaffAssignment(userId: string, restaurantId: string): Promise<StaffRoleEnum> {
    if (!this.prisma) return StaffRoleEnum.HOSTESS;

    const assignment = await this.prisma.restaurantStaff.findFirst({
      where: { userId, restaurantId, isActive: true },
    });

    if (!assignment) {
      throw new ForbiddenException(
        `Violación de aislamiento multi-tenant: No posee asignación activa en el restaurante solicitado (${restaurantId})`
      );
    }

    return assignment.staffRole as StaffRoleEnum;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const userContext: IUserContext | undefined = request.userContext || request.user;

    if (!userContext) {
      throw new ForbiddenException('Contexto de autenticación no inicializado');
    }

    if (userContext.role === SystemRoleEnum.SUPERADMIN) {
      return true;
    }

    const targetRestaurantId = extractTargetRestaurantId(request);
    if (!targetRestaurantId) {
      return true;
    }

    if (userContext.restaurantId && userContext.restaurantId !== targetRestaurantId) {
      throw new ForbiddenException(
        `Violación de aislamiento multi-tenant: Su asignación activa (${userContext.restaurantId}) no corresponde al restaurante solicitado (${targetRestaurantId})`
      );
    }

    if (this.prisma) {
      userContext.staffRole = await this.verifyStaffAssignment(userContext.userId, targetRestaurantId);
      userContext.restaurantId = targetRestaurantId;
      request.userContext = userContext;
      request.user = userContext;
    }

    return true;
  }
}
