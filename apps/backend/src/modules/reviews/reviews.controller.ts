import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ICreateReviewResponse,
  IRestaurantReviewPublicItem,
  ISaasAnalyticsSummary,
  SystemRoleEnum,
} from '@reservas/shared';
import { CurrentUser, IUserContext } from '../auth/decorators/current-user.decorator';
import { ContextHeaderGuard } from '../auth/guards/context-header.guard';
import { CreateReviewDto } from './dto/review.dto';
import { ReviewsService } from './reviews.service';

@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post('reviews')
  async createReview(@Body() dto: CreateReviewDto): Promise<ICreateReviewResponse> {
    return this.reviewsService.createReview(dto);
  }

  @Get('marketplace/restaurants/:slug/reviews')
  async getPublicReviews(@Param('slug') slug: string): Promise<IRestaurantReviewPublicItem[]> {
    return this.reviewsService.getRestaurantPublicReviews(slug);
  }

  @Get('admin/analytics')
  @UseGuards(ContextHeaderGuard)
  async getSaasAnalytics(@CurrentUser() user: IUserContext): Promise<ISaasAnalyticsSummary> {
    if (user?.role !== SystemRoleEnum.SUPERADMIN) {
      throw new ForbiddenException(
        'Solo el Super Administrador puede acceder a las métricas globales de la plataforma.'
      );
    }
    return this.reviewsService.getSaasAnalytics();
  }
}
