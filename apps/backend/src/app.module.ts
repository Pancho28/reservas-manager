import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './modules/auth/auth.module';
import { InternalApiKeyGuard } from './modules/auth/guards/internal-api-key.guard';
import { UsersModule } from './modules/users/users.module';
import { HealthModule } from './modules/health/health.module';
import { RestaurantsModule } from './modules/restaurants/restaurants.module';
import { PacingEngineModule } from './modules/pacing-engine/pacing-engine.module';
import { MailModule } from './modules/mail/mail.module';
import { ReservationsModule } from './modules/reservations/reservations.module';
import { FloorManagementModule } from './modules/floor-management/floor-management.module';
import { ReviewsModule } from './modules/reviews/reviews.module';
import { ReviewQueueModule } from './jobs/review-queue.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env'],
    }),
    PrismaModule,
    HealthModule,
    AuthModule,
    UsersModule,
    RestaurantsModule,
    PacingEngineModule,
    MailModule,
    ReviewQueueModule,
    ReservationsModule,
    FloorManagementModule,
    ReviewsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: InternalApiKeyGuard,
    },
  ],
})
export class AppModule {}
