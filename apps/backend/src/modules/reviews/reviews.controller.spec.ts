import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { StaffRoleEnum, SystemRoleEnum } from '@reservas/shared';
import { PrismaService } from '../../prisma/prisma.service';
import { IUserContext } from '../auth/decorators/current-user.decorator';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';

describe('ReviewsController', () => {
  let controller: ReviewsController;
  let reviewsService: {
    createReview: jest.Mock;
    getRestaurantPublicReviews: jest.Mock;
    getSaasAnalytics: jest.Mock;
  };

  const superadminUser: IUserContext = {
    userId: 'u-super',
    role: SystemRoleEnum.SUPERADMIN,
  };
  const adminUser: IUserContext = {
    userId: 'u-admin',
    role: SystemRoleEnum.STAFF,
    staffRole: StaffRoleEnum.RESTAURANT_ADMIN,
    restaurantId: 'rest-1',
  };
  const customerUser: IUserContext = {
    userId: 'u-cust',
    role: SystemRoleEnum.CUSTOMER,
  };

  beforeEach(async () => {
    reviewsService = {
      createReview: jest.fn().mockResolvedValue({ id: 'rev-1', overallScore: 4.67 }),
      getRestaurantPublicReviews: jest.fn().mockResolvedValue([]),
      getSaasAnalytics: jest.fn().mockResolvedValue({ totalUsers: 10 }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ReviewsController],
      providers: [
        { provide: ReviewsService, useValue: reviewsService },
        { provide: PrismaService, useValue: {} },
      ],
    }).compile();

    controller = module.get<ReviewsController>(ReviewsController);
  });

  it('debe permitir crear y consultar reseñas públicas y restringir admin/analytics a SUPERADMIN', async () => {
    await controller.createReview({
      reservationId: 'a1b2c3d4-e5f6-4a8b-9c0d-1e2f3a4b5c6d',
      manageToken: 'tok_live_123',
      ratingFood: 5,
      ratingAmbiance: 4,
      ratingService: 5,
    });
    expect(reviewsService.createReview).toHaveBeenCalled();

    await controller.getPublicReviews('la-trattoria');
    expect(reviewsService.getRestaurantPublicReviews).toHaveBeenCalledWith('la-trattoria');

    await controller.getSaasAnalytics(superadminUser);
    expect(reviewsService.getSaasAnalytics).toHaveBeenCalled();

    await expect(controller.getSaasAnalytics(adminUser)).rejects.toThrow(ForbiddenException);
    await expect(controller.getSaasAnalytics(customerUser)).rejects.toThrow(ForbiddenException);
  });
});
