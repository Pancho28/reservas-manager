import { Module } from '@nestjs/common';
import { FloorManagementController } from './floor-management.controller';
import { FloorManagementService } from './floor-management.service';

@Module({
  controllers: [FloorManagementController],
  providers: [FloorManagementService],
  exports: [FloorManagementService],
})
export class FloorManagementModule {}
