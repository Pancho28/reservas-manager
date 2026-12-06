import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { PacingEngineController } from './pacing-engine.controller';
import { PacingEngineService } from './pacing-engine.service';

@Module({
  imports: [PrismaModule],
  controllers: [PacingEngineController],
  providers: [PacingEngineService],
  exports: [PacingEngineService],
})
export class PacingEngineModule {}
