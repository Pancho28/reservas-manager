import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { SystemRoleEnum, StaffRoleEnum } from '@reservas/shared';

export interface IUserContext {
  userId: string;
  role: SystemRoleEnum;
  restaurantId?: string;
  staffRole?: StaffRoleEnum;
  requestId?: string;
}

export const CurrentUser = createParamDecorator(
  (data: keyof IUserContext | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest();
    const userContext: IUserContext | undefined = request.userContext;

    if (!userContext) {
      return null;
    }

    return data ? userContext[data] : userContext;
  }
);
